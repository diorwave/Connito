"""Background archiver: poll the Connito API and persist a per-cycle snapshot of
every miner's per-validator scores + derived rank, so historical standing survives the
public API's rolling window.

Runs as an asyncio task started in the app lifespan. Each poll fetches the leaderboard,
reads meta.last_completed_cycle, and — if that cycle isn't already stored — captures it.
"""

from __future__ import annotations

import asyncio

import httpx
from sqlalchemy import func, select

from app.config import get_settings
from app.core.logging import get_logger
from app.db.models import CycleSnapshot
from app.db.session import SessionLocal

log = get_logger("cycles")


def _mean(values: list[float | None]) -> float | None:
    nums = [v for v in values if isinstance(v, (int, float))]
    return sum(nums) / len(nums) if nums else None


async def _fetch_leaderboard(base: str) -> dict:
    async with httpx.AsyncClient(timeout=20.0) as client:
        resp = await client.get(f"{base.rstrip('/')}/api/v3/leaderboard")
        resp.raise_for_status()
        return resp.json()


async def _already_captured(cycle: int) -> bool:
    async with SessionLocal() as db:
        n = (
            await db.execute(
                select(func.count()).select_from(CycleSnapshot).where(CycleSnapshot.cycle == cycle)
            )
        ).scalar_one()
        return n > 0


def _build_rows(cycle: int, payload: dict) -> list[CycleSnapshot]:
    data = payload.get("data", {})
    leaderboard = data.get("leaderboard", []) or []
    baseline = (data.get("round") or {}).get("baseline_loss")

    # Derive rank by stake-weighted chain weight (same ordering the leaderboard uses).
    ordered = sorted(
        leaderboard,
        key=lambda r: (r.get("chain_weight_stake_weighted") or 0.0),
        reverse=True,
    )
    rank_by_uid = {r.get("uid"): i + 1 for i, r in enumerate(ordered)}

    rows: list[CycleSnapshot] = []
    for r in leaderboard:
        metrics = r.get("validator_metrics", []) or []
        per_validator = {
            str(m.get("validator_slot")): {
                "val_loss": m.get("val_loss"),
                "score_avg": m.get("score_avg"),
                "score_latest": m.get("score_latest"),
                "weight_submitted": m.get("weight_submitted"),
                "eval_status_code": m.get("eval_status_code"),
            }
            for m in metrics
        }
        rows.append(
            CycleSnapshot(
                cycle=cycle,
                miner_uid=r.get("uid"),
                hotkey=r.get("hotkey") or "",
                rank=rank_by_uid.get(r.get("uid")),
                chain_weight=r.get("chain_weight_stake_weighted"),
                incentive=r.get("incentive"),
                val_loss_mean=_mean([m.get("val_loss") for m in metrics]),
                score_mean=_mean([m.get("score_avg") for m in metrics]),
                baseline_loss=baseline,
                cohort=r.get("cohort_group"),
                per_validator=per_validator,
            )
        )
    return rows


async def capture_once() -> int | None:
    """Capture the latest completed cycle if not already stored. Returns the cycle
    number when a new snapshot was written, else None."""
    s = get_settings()
    payload = await _fetch_leaderboard(s.connito_api_base_url)
    cycle = (payload.get("meta") or {}).get("last_completed_cycle")
    if cycle is None:
        log.warning("cycles: no last_completed_cycle in API response; skipping")
        return None

    if await _already_captured(int(cycle)):
        return None

    rows = _build_rows(int(cycle), payload)
    if not rows:
        log.warning("cycles: empty leaderboard for cycle %s; skipping", cycle)
        return None

    async with SessionLocal() as db:
        db.add_all(rows)
        await db.commit()
    log.info("cycles: captured cycle %s (%d miners)", cycle, len(rows))
    return int(cycle)


async def run_capture_loop() -> None:
    """Poll forever, capturing each new completed cycle. Errors are logged and retried."""
    s = get_settings()
    log.info(
        "cycles: archiver started (every %ss from %s)",
        s.cycle_poll_seconds,
        s.connito_api_base_url,
    )
    while True:
        try:
            await capture_once()
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            log.warning("cycles: capture failed — %s: %s", type(exc).__name__, exc)
        await asyncio.sleep(s.cycle_poll_seconds)
