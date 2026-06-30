"""SSH executor — connects to the operator-provided VPS with the operator-provided
key, sending ONLY a fixed action token. No shell building, no input concatenation.

The target host/port/user/key come from the per-session Connection (entered after
auth), not from server config. Host keys are verified via TOFU (pinned on first
connect) or against an operator-declared host key.
"""

from __future__ import annotations

from dataclasses import dataclass

import asyncssh

from app.config import get_settings
from app.control.actions import ControlAction
from app.control.connection import Connection
from app.core.logging import get_logger

log = get_logger("ssh.control")


@dataclass(frozen=True)
class SshResult:
    exit_code: int
    stdout: str
    stderr: str


class SshError(Exception):
    pass


def _known_hosts_for(conn: Connection):
    """Return asyncssh `known_hosts` for this connection.

    - declared or pinned host key -> strict verification against it
    - neither (first TOFU connect) -> None (accept, then pin the seen key)
    """
    host_key = conn.declared_host_key or conn.pinned_host_key
    if host_key:
        # known_hosts file content: "<host> <key-type> <base64>".
        return f"{conn.host} {host_key.strip()}\n".encode("utf-8")
    return None  # TOFU first connect


async def run_action(action: ControlAction, conn: Connection) -> SshResult:
    """Connect using the session's key + host and run the fixed action token."""
    s = get_settings()
    target = f"{conn.user}@{conn.host}:{conn.port}"

    try:
        client_key = asyncssh.import_private_key(conn.private_key)
    except (asyncssh.KeyImportError, ValueError) as exc:
        log.warning("control %s — bad key: %s: %s", target, type(exc).__name__, exc)
        raise SshError(f"Invalid SSH private key: {type(exc).__name__}: {exc}") from None

    log.info("control → connecting %s to run %r (timeout=%ss)", target, action.value,
             s.ssh_timeout_seconds)
    try:
        async with asyncssh.connect(
            host=conn.host,
            port=conn.port,
            username=conn.user,
            client_keys=[client_key],
            known_hosts=_known_hosts_for(conn),
            connect_timeout=s.ssh_timeout_seconds,
            # Key-only: no password is provided, so asyncssh won't fall back to it.
            password=None,
        ) as c:
            # TOFU: pin the server host key on the first successful connect.
            if conn.declared_host_key is None and conn.pinned_host_key is None:
                hk = c.get_server_host_key()
                if hk is not None:
                    conn.pinned_host_key = hk.export_public_key().decode("utf-8").strip()

            result = await c.run(
                action.value,  # fixed token from the closed enum
                check=False,
                timeout=s.ssh_timeout_seconds,
            )
            exit_code = int(result.exit_status if result.exit_status is not None else -1)
            log.info("control ✓ %s ran %r → exit=%s stderr=%r", target, action.value,
                     exit_code, _as_text(result.stderr)[:200])
            return SshResult(
                exit_code=exit_code,
                stdout=_as_text(result.stdout),
                stderr=_as_text(result.stderr),
            )
    except Exception as exc:
        # Any SSH-boundary failure (connect/auth/host-key/timeout) becomes a clean
        # SshError so the action is recorded FAILED rather than raising a 500.
        log.warning("control ✗ %s — %s: %s", target, type(exc).__name__, exc)
        raise SshError(f"SSH execution failed: {type(exc).__name__}: {exc}") from None


def _as_text(value: object) -> str:
    if isinstance(value, bytes):
        return value.decode("utf-8", errors="replace")
    return str(value or "")
