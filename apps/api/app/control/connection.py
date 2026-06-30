"""Per-session VPS connection (host + SSH key), provided by the operator AFTER auth.

The operator owns the VPS and supplies its IP + a dedicated SSH private key through
the authenticated UI. We hold this ONLY in memory, keyed by session id — the private
key is never written to the database, the logs, or disk. It is dropped on disconnect,
logout, or backend restart (the operator simply re-enters it).

Host-key handling is trust-on-first-use (TOFU): the server host key seen on the first
connection is pinned for the session and verified on every subsequent connection. The
operator may also supply a known host key up front for strict checking from the start.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Connection:
    host: str
    port: int
    user: str
    private_key: str  # PEM / OpenSSH, unencrypted; in memory only
    declared_host_key: str | None = None  # optional operator-supplied host key (strict)
    pinned_host_key: str | None = None  # TOFU-captured on first connect


class ConnectionStore:
    """In-memory map of session_id -> Connection."""

    def __init__(self) -> None:
        self._by_session: dict[str, Connection] = {}

    def set(self, session_id: str, conn: Connection) -> None:
        self._by_session[session_id] = conn

    def get(self, session_id: str) -> Connection | None:
        return self._by_session.get(session_id)

    def clear(self, session_id: str) -> None:
        self._by_session.pop(session_id, None)


# Process-wide store (single backend instance).
connection_store = ConnectionStore()
