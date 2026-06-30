"""Fetch real system metrics from a registered miner server over SSH.

Runs ONE read-only stats command and parses key=value lines. This is genuinely live
data from the box (uptime, cores, load, memory, temperature). True ASIC metrics
(hashrate/power/efficiency) don't exist on a general training VPS, so those are left
null and render as "—" in the UI.

Note: if the operator's key is bound to a forced command (dashboard-cmd.sh), arbitrary
commands are rejected — add a `get_metrics` case there to support that hardening. With
a normal (non-forced) key this runs directly.
"""

from __future__ import annotations

from dataclasses import dataclass

import asyncssh

from app.config import get_settings
from app.core.logging import get_logger
from app.hardware.keystore import HardwareKey

log = get_logger("ssh.metrics")

# Single command; every line is best-effort and tolerant of missing tools/files.
# GPU lines (util/temp/power) come from nvidia-smi when present — that's where a
# training miner's real Power and Temperature live.
STATS_CMD = r"""
echo "online=1"
awk '{print "uptime_s="$1}' /proc/uptime 2>/dev/null
(nproc 2>/dev/null || echo) | awk 'NF{print "cores="$1}'
awk '{print "load1="$1}' /proc/loadavg 2>/dev/null
awk '/MemTotal/{t=$2} /MemAvailable/{a=$2} END{if(t>0) printf "mem_pct=%.1f\n",(t-a)/t*100}' /proc/meminfo 2>/dev/null
cat /sys/class/thermal/thermal_zone0/temp 2>/dev/null | awk 'NF{printf "cpu_temp_c=%.0f\n",$1/1000}'
if command -v nvidia-smi >/dev/null 2>&1; then
  nvidia-smi --query-gpu=utilization.gpu,temperature.gpu,power.draw,memory.used,memory.total \
    --format=csv,noheader,nounits 2>/dev/null | awk -F', *' '
    NF>=3 { u+=$1; if($2>tmax)tmax=$2; p+=$3; mu+=$4; mt+=$5; n++ }
    END { if(n>0){ printf "gpu_count=%d\n",n; printf "gpu_util=%.0f\n",u/n;
                   printf "gpu_temp_c=%.0f\n",tmax; printf "gpu_power_w=%.0f\n",p;
                   if(mt>0) printf "gpu_mem_pct=%.0f\n",mu/mt*100 } }'
fi
"""


@dataclass
class Metrics:
    online: bool
    uptime_seconds: float | None = None
    cores: int | None = None
    load1: float | None = None
    cpu_pct: float | None = None
    mem_pct: float | None = None
    temperature_c: float | None = None  # GPU temp if available, else CPU thermal
    # GPU (nvidia-smi) — real power + util for training miners.
    gpu_count: int | None = None
    gpu_util_pct: float | None = None
    gpu_power_w: float | None = None
    gpu_mem_pct: float | None = None
    error: str | None = None


def _known_hosts(key: HardwareKey):
    hk = key.declared_host_key or key.pinned_host_key
    if hk:
        return f"{key.host} {hk.strip()}\n".encode("utf-8")
    return None  # TOFU first connect


def _to_float(v: str) -> float | None:
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _parse(stdout: str) -> Metrics:
    kv: dict[str, str] = {}
    for line in (stdout or "").splitlines():
        if "=" in line:
            k, _, v = line.partition("=")
            kv[k.strip()] = v.strip()

    cores_f = _to_float(kv.get("cores", ""))
    load1 = _to_float(kv.get("load1", ""))
    cpu_pct = None
    if load1 is not None and cores_f:
        cpu_pct = max(0.0, min(100.0, load1 / cores_f * 100.0))

    gpu_count_f = _to_float(kv.get("gpu_count", ""))
    gpu_temp = _to_float(kv.get("gpu_temp_c", ""))
    cpu_temp = _to_float(kv.get("cpu_temp_c", ""))

    return Metrics(
        online=kv.get("online") == "1",
        uptime_seconds=_to_float(kv.get("uptime_s", "")),
        cores=int(cores_f) if cores_f else None,
        load1=load1,
        cpu_pct=cpu_pct,
        mem_pct=_to_float(kv.get("mem_pct", "")),
        temperature_c=gpu_temp if gpu_temp is not None else cpu_temp,
        gpu_count=int(gpu_count_f) if gpu_count_f else None,
        gpu_util_pct=_to_float(kv.get("gpu_util", "")),
        gpu_power_w=_to_float(kv.get("gpu_power_w", "")),
        gpu_mem_pct=_to_float(kv.get("gpu_mem_pct", "")),
    )


async def fetch_metrics(key: HardwareKey) -> Metrics:
    """Connect with the in-memory key, run the stats command, parse the result.
    Any SSH-boundary failure returns Metrics(online=False, error=...) — never raises."""
    s = get_settings()
    target = f"{key.user}@{key.host}:{key.port}"
    try:
        client_key = asyncssh.import_private_key(key.private_key)
    except (asyncssh.KeyImportError, ValueError) as exc:
        log.warning("metrics %s — bad key: %s: %s", target, type(exc).__name__, exc)
        return Metrics(online=False, error=f"Invalid SSH key: {type(exc).__name__}: {exc}")

    log.info("metrics → connecting %s (timeout=%ss, host_key=%s)", target,
             s.ssh_timeout_seconds, "strict" if _known_hosts(key) else "TOFU")
    try:
        async with asyncssh.connect(
            host=key.host,
            port=key.port,
            username=key.user,
            client_keys=[client_key],
            known_hosts=_known_hosts(key),
            connect_timeout=s.ssh_timeout_seconds,
            password=None,
        ) as c:
            # TOFU: pin the host key on first successful connect.
            if key.declared_host_key is None and key.pinned_host_key is None:
                hk = c.get_server_host_key()
                if hk is not None:
                    key.pinned_host_key = hk.export_public_key().decode("utf-8").strip()

            result = await c.run(STATS_CMD, check=False, timeout=s.ssh_timeout_seconds)
            stdout = result.stdout if isinstance(result.stdout, str) else str(result.stdout or "")
            metrics = _parse(stdout)
            if not metrics.online:
                # Reached the host but got no parseable stats (e.g. forced-command key).
                err = result.stderr if isinstance(result.stderr, str) else ""
                metrics.error = (err or "No metrics returned").strip()[:300]
                log.warning("metrics %s — connected but no stats. stderr=%r stdout=%r",
                            target, (err or "")[:200], (stdout or "")[:200])
            else:
                log.info("metrics ✓ %s online uptime=%ss cpu=%s%% temp=%s°C",
                         target, metrics.uptime_seconds, metrics.cpu_pct, metrics.temperature_c)
            return metrics
    except Exception as exc:  # noqa: BLE001 - SSH boundary: surface, don't crash
        log.warning("metrics ✗ %s — %s: %s", target, type(exc).__name__, exc)
        return Metrics(online=False, error=f"{type(exc).__name__}: {exc}"[:300])
