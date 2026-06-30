"""Queries over the per-cycle archive."""

from __future__ import annotations

from sqlalchemy import distinct, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.cycles.schemas import CyclePoint, CyclesIndex, MinerCycleSeries
from app.db.models import CycleSnapshot


async def list_cycles(db: AsyncSession) -> CyclesIndex:
    rows = (
        await db.execute(
            select(distinct(CycleSnapshot.cycle)).order_by(CycleSnapshot.cycle.asc())
        )
    ).scalars().all()
    cycles = [int(c) for c in rows]
    return CyclesIndex(
        cycles=cycles,
        count=len(cycles),
        latest=cycles[-1] if cycles else None,
        earliest=cycles[0] if cycles else None,
    )


def _to_point(s: CycleSnapshot) -> CyclePoint:
    return CyclePoint(
        cycle=s.cycle,
        rank=s.rank,
        chain_weight=s.chain_weight,
        incentive=s.incentive,
        val_loss_mean=s.val_loss_mean,
        score_mean=s.score_mean,
        baseline_loss=s.baseline_loss,
        cohort=s.cohort,
        per_validator=s.per_validator or {},
    )


async def miner_series(db: AsyncSession, *, uid: int, limit: int = 200) -> MinerCycleSeries:
    rows = (
        await db.execute(
            select(CycleSnapshot)
            .where(CycleSnapshot.miner_uid == uid)
            .order_by(CycleSnapshot.cycle.desc())
            .limit(limit)
        )
    ).scalars().all()
    points = [_to_point(s) for s in rows][::-1]  # ascending by cycle
    return MinerCycleSeries(miner_uid=uid, points=points)
