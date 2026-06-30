"""Control routes (auth required). The operator configures their VPS connection
(host + key) after login; actions are validated against the enum before any SSH."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import get_current_session
from app.control import service
from app.control.actions import parse_action
from app.control.connection import Connection, connection_store
from app.control.schemas import (
    ConnectionInfo,
    ConnectionRequest,
    ControlResult,
    LogsResponse,
    StatusReport,
)
from app.core import errors
from app.core.logging import recent_logs
from app.core.security import TokenClaims
from app.db.session import get_db
from app.hardware import service as hardware_service
from app.hardware.schemas import HardwareCreate

router = APIRouter(prefix="/control", tags=["control"])


# --- VPS connection (per session; held in memory only) ---


@router.put("/connection", response_model=ConnectionInfo)
async def set_connection(
    req: ConnectionRequest,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ConnectionInfo:
    connection_store.set(
        claims.session_id,
        Connection(
            host=req.host.strip(),
            port=req.port,
            user=req.user.strip(),
            private_key=req.private_key,
            declared_host_key=(req.host_key.strip() if req.host_key else None),
        ),
    )
    # Connecting a server also REGISTERS it in Hardware (metadata persisted; the key
    # is stored in memory so Hardware can fetch live metrics for it).
    await hardware_service.register(
        db,
        hotkey=claims.hotkey,
        req=HardwareCreate(
            host=req.host,
            port=req.port,
            user=req.user,
            private_key=req.private_key,
            host_key=req.host_key,
        ),
    )
    return _connection_info(claims.session_id)


@router.get("/connection", response_model=ConnectionInfo)
async def get_connection(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
) -> ConnectionInfo:
    return _connection_info(claims.session_id)


@router.delete("/connection", response_model=ConnectionInfo)
async def delete_connection(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
) -> ConnectionInfo:
    connection_store.clear(claims.session_id)
    return ConnectionInfo(configured=False)


def _connection_info(session_id: str) -> ConnectionInfo:
    conn = connection_store.get(session_id)
    if conn is None:
        return ConnectionInfo(configured=False)
    return ConnectionInfo(
        configured=True,
        host=conn.host,
        port=conn.port,
        user=conn.user,
        host_key_pinned=bool(conn.declared_host_key or conn.pinned_host_key),
    )


# --- Status + actions ---


@router.get("/status", response_model=StatusReport)
async def status(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> StatusReport:
    return await service.status_report(db, session_id=claims.session_id, hotkey=claims.hotkey)


@router.get("/logs", response_model=LogsResponse)
async def logs(
    _claims: Annotated[TokenClaims, Depends(get_current_session)],
    limit: int = 200,
    after_seq: int | None = None,
) -> LogsResponse:
    """Recent SSH/control log lines for the in-app console. `after_seq` returns only
    lines newer than a cursor (for incremental, terminal-style streaming)."""
    return LogsResponse(lines=recent_logs(limit=min(limit, 500), after_seq=after_seq))


@router.post("/{action}", response_model=ControlResult)
async def control(
    action: str,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ControlResult:
    # Validate FIRST — an unknown action never reaches the SSH executor.
    try:
        parsed = parse_action(action)
    except ValueError:
        raise errors.bad_request("unknown_action", f"Unknown control action: {action!r}")

    return await service.execute(
        db, session_id=claims.session_id, hotkey=claims.hotkey, action=parsed
    )
