"""Hardware routes (auth required): list registered miner servers with live SSH
metrics, register/update a server, and remove one."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import get_current_session
from app.core import errors
from app.core.security import TokenClaims
from app.db.session import get_db
from app.hardware import service
from app.hardware.schemas import HardwareCreate, HardwareItem, HardwareListResponse
from app.hardware.keystore import hardware_key_store

router = APIRouter(prefix="/hardware", tags=["hardware"])


@router.get("", response_model=HardwareListResponse)
async def list_hardware(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> HardwareListResponse:
    return await service.list_with_metrics(db, hotkey=claims.hotkey)


@router.post("", response_model=HardwareItem)
async def register_hardware(
    req: HardwareCreate,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> HardwareItem:
    hw = await service.register(db, hotkey=claims.hotkey, req=req)
    # Return the row immediately; metrics are fetched lazily by the next list poll.
    from app.hardware.schemas import HardwareMetrics

    return HardwareItem(
        id=hw.id,
        label=hw.label,
        model=hw.model,
        host=hw.host,
        port=hw.port,
        user=hw.user,
        key_loaded=hardware_key_store.has(hw.id),
        metrics=HardwareMetrics(status="offline", online=False),
    )


@router.delete("/{hardware_id}", status_code=204)
async def delete_hardware(
    hardware_id: str,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> None:
    ok = await service.delete(db, hotkey=claims.hotkey, hardware_id=hardware_id)
    if not ok:
        raise errors.bad_request("not_found", "No such hardware for this operator")
