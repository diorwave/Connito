"""Cycle-archive read schemas."""

from __future__ import annotations

from pydantic import BaseModel


class ValidatorScore(BaseModel):
    val_loss: float | None = None
    score_avg: float | None = None
    score_latest: float | None = None
    weight_submitted: float | None = None
    eval_status_code: int | None = None


class CyclePoint(BaseModel):
    """One miner's standing at a single cycle."""

    cycle: int
    rank: int | None = None
    chain_weight: float | None = None
    incentive: float | None = None
    val_loss_mean: float | None = None
    score_mean: float | None = None
    baseline_loss: float | None = None
    cohort: str | None = None
    per_validator: dict[str, ValidatorScore] = {}


class MinerCycleSeries(BaseModel):
    miner_uid: int
    points: list[CyclePoint]  # ascending by cycle


class CyclesIndex(BaseModel):
    cycles: list[int]
    count: int
    latest: int | None = None
    earliest: int | None = None
