"""Append-only audit writes. A row is created PENDING and transitions ONCE to
DONE/FAILED on the same request. Rows are never deleted."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import AuditLog


async def create_pending(
    db: AsyncSession, *, hotkey: str, action: str, params: dict
) -> AuditLog:
    row = AuditLog(hotkey=hotkey, action=action, params=params, status="PENDING")
    db.add(row)
    await db.flush()  # populate row.id
    return row


async def mark(
    db: AsyncSession,
    row: AuditLog,
    *,
    status: str,
    output: str | None = None,
    error: str | None = None,
) -> AuditLog:
    """Single allowed transition: PENDING -> DONE/FAILED."""
    row.status = status
    row.output = output
    row.error = error
    await db.flush()
    return row


async def list_recent(db: AsyncSession, *, limit: int = 50) -> list[AuditLog]:
    result = await db.execute(select(AuditLog).order_by(AuditLog.ts.desc()).limit(limit))
    return list(result.scalars().all())
