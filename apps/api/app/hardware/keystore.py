"""In-memory SSH key material for registered hardware, keyed by hardware id.

Mirrors the control-plane security model: the private key is held ONLY in memory and
never persisted to the DB, logs, or disk. Hardware ROWS persist (host/port/user/label),
but their keys are dropped on backend restart — a registered miner then reads as
"offline" until the operator reconnects it and re-supplies the key.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class HardwareKey:
    host: str
    port: int
    user: str
    private_key: str  # PEM / OpenSSH, unencrypted; in memory only
    declared_host_key: str | None = None  # operator-supplied host key (strict)
    pinned_host_key: str | None = None  # TOFU-captured on first connect


class HardwareKeyStore:
    """Process-wide map of hardware_id -> HardwareKey (in memory only)."""

    def __init__(self) -> None:
        self._by_id: dict[str, HardwareKey] = {}

    def set(self, hardware_id: str, key: HardwareKey) -> None:
        self._by_id[hardware_id] = key

    def get(self, hardware_id: str) -> HardwareKey | None:
        return self._by_id.get(hardware_id)

    def has(self, hardware_id: str) -> bool:
        return hardware_id in self._by_id

    def clear(self, hardware_id: str) -> None:
        self._by_id.pop(hardware_id, None)


hardware_key_store = HardwareKeyStore()
