"""Control orchestration: validate -> audit(PENDING) -> SSH -> audit(DONE/FAILED).

The SSH runner is injectable (`runner`) so tests can assert it is never reached
with unvalidated input.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.audit import service as audit_service
from app.control import ssh
from app.control.actions import ControlAction
from app.control.connection import Connection, connection_store
from app.control.schemas import ControlResult, StatusReport
from app.core import errors

Runner = Callable[[ControlAction, Connection], Awaitable[ssh.SshResult]]


def _require_connection(session_id: str) -> Connection:
    conn = connection_store.get(session_id)
    if conn is None:
        raise errors.ApiError(
            "no_connection",
            "No VPS connection configured for this session",
            http_status=409,
        )
    return conn


async def execute(
    db: AsyncSession,
    *,
    session_id: str,
    hotkey: str,
    action: ControlAction,
    runner: Runner | None = None,
) -> ControlResult:
    """Run a validated action against the session's VPS connection."""
    conn = _require_connection(session_id)
    run = runner or ssh.run_action

    # Step 2: audit row first (PENDING), so every attempt is recorded.
    audit = await audit_service.create_pending(db, hotkey=hotkey, action=action.value, params={})

    # Step 3: SSH (fixed token only) to the operator-provided host.
    try:
        result = await run(action, conn)
    except ssh.SshError as exc:
        await audit_service.mark(db, audit, status="FAILED", error=str(exc))
        return ControlResult(action=action, status="FAILED", error=str(exc), audit_id=audit.id)

    # Step 4: record outcome.
    ok = result.exit_code == 0
    status = "DONE" if ok else "FAILED"
    error = None if ok else (result.stderr or f"exit code {result.exit_code}")
    await audit_service.mark(db, audit, status=status, output=result.stdout, error=error)

    return ControlResult(
        action=action,
        status=status,
        exit_code=result.exit_code,
        output=result.stdout,
        error=error,
        audit_id=audit.id,
    )


async def status_report(
    db: AsyncSession, *, session_id: str, hotkey: str, runner: Runner | None = None
) -> StatusReport:
    """Run GET_STATUS and parse trainer up/down for the live indicator."""
    result = await execute(
        db, session_id=session_id, hotkey=hotkey, action=ControlAction.GET_STATUS, runner=runner
    )
    if result.status == "FAILED":
        return StatusReport(reachable=False, error=result.error)

    raw = (result.output or "").strip()
    return StatusReport(reachable=True, trainer_up=_parse_trainer_up(raw), raw=raw)


def _parse_trainer_up(raw: str) -> bool | None:
    """The status script prints a line like `trainer: active` / `trainer: inactive`."""
    text = raw.lower()
    if "active" in text and "inactive" not in text:
        return True
    if "inactive" in text or "failed" in text or "dead" in text:
        return False
    return None
