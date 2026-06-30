"""Hardware orchestration: register servers (metadata persisted, key in memory) and
list them with live SSH metrics, plus aggregate summary.
"""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Hardware
from app.hardware import ssh_metrics
from app.hardware.keystore import HardwareKey, hardware_key_store
from app.hardware.schemas import (
    HardwareCreate,
    HardwareItem,
    HardwareListResponse,
    HardwareMetrics,
    HardwareSummary,
)


async def register(db: AsyncSession, *, hotkey: str, req: HardwareCreate) -> Hardware:
    """Upsert a server by (hotkey, host, port). Persists metadata; stashes the key
    in memory so metrics can be fetched. Re-registering refreshes user/model/key."""
    host = req.host.strip()
    user = req.user.strip() or "connito"

    existing = (
        await db.execute(
            select(Hardware).where(
                Hardware.hotkey == hotkey, Hardware.host == host, Hardware.port == req.port
            )
        )
    ).scalar_one_or_none()

    if existing is not None:
        hw = existing
        hw.user = user
        if req.model is not None:
            hw.model = req.model
        if req.label:
            hw.label = req.label
    else:
        count = (
            await db.execute(
                select(func.count()).select_from(Hardware).where(Hardware.hotkey == hotkey)
            )
        ).scalar_one()
        hw = Hardware(
            hotkey=hotkey,
            label=req.label or f"MINER-{count + 1:03d}",
            model=req.model,
            host=host,
            port=req.port,
            user=user,
        )
        db.add(hw)

    await db.flush()  # assign hw.id

    hardware_key_store.set(
        hw.id,
        HardwareKey(
            host=hw.host,
            port=hw.port,
            user=hw.user,
            private_key=req.private_key,
            declared_host_key=(req.host_key.strip() if req.host_key else None),
        ),
    )
    return hw


async def delete(db: AsyncSession, *, hotkey: str, hardware_id: str) -> bool:
    hw = (
        await db.execute(
            select(Hardware).where(Hardware.id == hardware_id, Hardware.hotkey == hotkey)
        )
    ).scalar_one_or_none()
    if hw is None:
        return False
    await db.delete(hw)
    hardware_key_store.clear(hardware_id)
    return True


def _format(hw: Hardware, m: ssh_metrics.Metrics) -> HardwareItem:
    # Compute efficiency = GPU utilization per watt (%/W) when both are known.
    eff = None
    if m.gpu_util_pct is not None and m.gpu_power_w and m.gpu_power_w > 0:
        eff = m.gpu_util_pct / m.gpu_power_w
    return HardwareItem(
        id=hw.id,
        label=hw.label,
        model=hw.model,
        host=hw.host,
        port=hw.port,
        user=hw.user,
        key_loaded=hardware_key_store.has(hw.id),
        metrics=HardwareMetrics(
            status="online" if m.online else "offline",
            online=m.online,
            power_w=m.gpu_power_w,  # real GPU power draw (nvidia-smi)
            efficiency_util_per_w=eff,
            temperature_c=m.temperature_c,
            uptime_seconds=m.uptime_seconds,
            cpu_pct=m.cpu_pct,
            mem_pct=m.mem_pct,
            cores=m.cores,
            gpu_count=m.gpu_count,
            gpu_util_pct=m.gpu_util_pct,
            gpu_mem_pct=m.gpu_mem_pct,
            error=m.error,
        ),
    )


async def list_with_metrics(db: AsyncSession, *, hotkey: str) -> HardwareListResponse:
    rows = list(
        (
            await db.execute(
                select(Hardware).where(Hardware.hotkey == hotkey).order_by(Hardware.created_at)
            )
        ).scalars()
    )

    async def one(hw: Hardware) -> ssh_metrics.Metrics:
        key = hardware_key_store.get(hw.id)
        if key is None:
            return ssh_metrics.Metrics(
                online=False, error="No SSH key in memory — reconnect this server"
            )
        return await ssh_metrics.fetch_metrics(key)

    metrics = await asyncio.gather(*[one(hw) for hw in rows]) if rows else []

    now = datetime.now(timezone.utc)
    items: list[HardwareItem] = []
    online = 0
    temps: list[float] = []
    cpus: list[float] = []
    powers: list[float] = []
    for hw, m in zip(rows, metrics):
        if m.online:
            online += 1
            hw.last_seen_at = now
            if m.temperature_c is not None:
                temps.append(m.temperature_c)
            if m.cpu_pct is not None:
                cpus.append(m.cpu_pct)
            if m.gpu_power_w is not None:
                powers.append(m.gpu_power_w)
        items.append(_format(hw, m))

    total = len(rows)
    summary = HardwareSummary(
        total_miners=total,
        online=online,
        offline=total - online,
        total_power_w=sum(powers) if powers else None,
        avg_temperature_c=(sum(temps) / len(temps)) if temps else None,
        avg_cpu_pct=(sum(cpus) / len(cpus)) if cpus else None,
    )
    return HardwareListResponse(items=items, summary=summary)
