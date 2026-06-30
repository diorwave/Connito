"""Per-user pin storage. All operations are scoped to one hotkey and idempotent."""

from __future__ import annotations

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Pin


async def list_pins(db: AsyncSession, hotkey: str) -> list[int]:
    """Miner UIDs the user pinned, oldest first."""
    result = await db.execute(
        select(Pin.miner_uid).where(Pin.hotkey == hotkey).order_by(Pin.created_at)
    )
    return list(result.scalars().all())


async def add_pin(db: AsyncSession, hotkey: str, miner_uid: int) -> None:
    """Idempotent: pinning an already-pinned uid is a no-op (no duplicate row)."""
    existing = await db.execute(
        select(Pin.id).where(Pin.hotkey == hotkey, Pin.miner_uid == miner_uid)
    )
    if existing.scalar_one_or_none() is None:
        db.add(Pin(hotkey=hotkey, miner_uid=miner_uid))
        await db.flush()


async def remove_pin(db: AsyncSession, hotkey: str, miner_uid: int) -> None:
    """Idempotent: removing a non-existent pin is a no-op."""
    await db.execute(delete(Pin).where(Pin.hotkey == hotkey, Pin.miner_uid == miner_uid))
