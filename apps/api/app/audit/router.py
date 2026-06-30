"""GET /audit — recent control actions (auth required)."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.audit import service
from app.auth.deps import get_current_session
from app.core.security import TokenClaims
from app.db.session import get_db

router = APIRouter(prefix="/audit", tags=["audit"])


class AuditEntry(BaseModel):
    id: str
    ts: datetime
    hotkey: str
    action: str
    status: str
    output: str | None = None
    error: str | None = None


@router.get("", response_model=list[AuditEntry])
async def list_audit(
    _claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[AuditEntry]:
    rows = await service.list_recent(db, limit=limit)
    return [
        AuditEntry(
            id=r.id,
            ts=r.ts,
            hotkey=r.hotkey,
            action=r.action,
            status=r.status,
            output=r.output,
            error=r.error,
        )
        for r in rows
    ]
