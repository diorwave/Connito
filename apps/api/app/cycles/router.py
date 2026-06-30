"""Cycle-archive read routes. Public — this is archived public network data (no auth),
consumed by the dashboard's comparison/history views."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.cycles import service
from app.cycles.schemas import CyclesIndex, MinerCycleSeries
from app.db.session import get_db

router = APIRouter(prefix="/cycles", tags=["cycles"])


@router.get("", response_model=CyclesIndex)
async def cycles_index(db: Annotated[AsyncSession, Depends(get_db)]) -> CyclesIndex:
    """Which cycles we've archived (ascending), plus earliest/latest."""
    return await service.list_cycles(db)


@router.get("/miner/{uid}", response_model=MinerCycleSeries)
async def miner_cycle_series(
    uid: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    limit: int = 200,
) -> MinerCycleSeries:
    """A miner's archived standing per cycle (ascending), incl. per-validator scores."""
    return await service.miner_series(db, uid=uid, limit=min(limit, 1000))
