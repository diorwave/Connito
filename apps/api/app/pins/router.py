"""Pins routes (auth required). Hotkey comes from the session, never the request body."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.deps import get_current_session
from app.core.security import TokenClaims
from app.db.session import get_db
from app.pins import service
from app.pins.schemas import PinRequest

router = APIRouter(prefix="/pins", tags=["pins"])


@router.get("", response_model=list[int])
async def get_pins(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[int]:
    return await service.list_pins(db, claims.hotkey)


@router.post("", response_model=list[int])
async def add_pin(
    req: PinRequest,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[int]:
    await service.add_pin(db, claims.hotkey, req.miner_uid)
    return await service.list_pins(db, claims.hotkey)


@router.delete("/{miner_uid}", response_model=list[int])
async def delete_pin(
    miner_uid: int,
    claims: Annotated[TokenClaims, Depends(get_current_session)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> list[int]:
    await service.remove_pin(db, claims.hotkey, miner_uid)
    return await service.list_pins(db, claims.hotkey)
