"""Hardware (registered miner servers) request/response schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field


class HardwareCreate(BaseModel):
    """Register (or update) a miner server. The private key is held in memory only."""

    host: str = Field(min_length=1, description="VPS IP or hostname")
    port: int = Field(default=22, ge=1, le=65535)
    user: str = Field(min_length=1, default="connito")
    private_key: str = Field(min_length=1, description="Unencrypted PEM/OpenSSH private key")
    host_key: str | None = Field(default=None, description="Optional host key for strict checking")
    model: str | None = Field(default=None, description="Optional model label, e.g. hardware type")
    label: str | None = Field(default=None, description="Optional display id; auto-assigned if absent")


class HardwareMetrics(BaseModel):
    """Live metrics for one server. ASIC-only fields (hashrate/power/efficiency) are
    null on a training VPS and render as '—'; the rest are real values over SSH."""

    status: str  # online | offline
    online: bool
    hashrate_ths: float | None = None  # no ASIC hashrate on a training VPS
    power_w: float | None = None  # real GPU power draw (nvidia-smi) when present
    efficiency_jth: float | None = None  # J/TH — N/A on a training VPS
    # Real compute efficiency: GPU utilization per watt (%/W); higher = more compute/W.
    efficiency_util_per_w: float | None = None
    temperature_c: float | None = None  # GPU temp if available, else CPU thermal
    uptime_seconds: float | None = None
    cpu_pct: float | None = None
    mem_pct: float | None = None
    cores: int | None = None
    gpu_count: int | None = None
    gpu_util_pct: float | None = None
    gpu_mem_pct: float | None = None
    error: str | None = None


class HardwareItem(BaseModel):
    id: str
    label: str
    model: str | None
    host: str
    port: int
    user: str
    key_loaded: bool  # whether an SSH key is in memory (else: reconnect to get metrics)
    metrics: HardwareMetrics


class HardwareSummary(BaseModel):
    total_miners: int
    online: int
    offline: int
    total_hashrate_ths: float | None = None
    total_power_w: float | None = None
    avg_efficiency_jth: float | None = None
    avg_temperature_c: float | None = None
    avg_cpu_pct: float | None = None


class HardwareListResponse(BaseModel):
    items: list[HardwareItem]
    summary: HardwareSummary
