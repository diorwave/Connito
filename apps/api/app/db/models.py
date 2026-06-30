"""SQLAlchemy models — only sessions and an append-only audit log (per spec)."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _uuid() -> str:
    return str(uuid.uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Session(Base):
    """An issued operator session (one row per successful auth)."""

    __tablename__ = "sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    hotkey: Mapped[str] = mapped_column(String(64), index=True)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked: Mapped[bool] = mapped_column(default=False)


class AuditLog(Base):
    """Append-only control-action log. Only status/output/error transition once
    (PENDING -> DONE/FAILED) on the originating request; rows are never deleted."""

    __tablename__ = "audit_log"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    ts: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    hotkey: Mapped[str] = mapped_column(String(64), index=True)
    action: Mapped[str] = mapped_column(String(32))
    params: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(16), default="PENDING")  # PENDING/DONE/FAILED
    output: Mapped[str | None] = mapped_column(Text, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)


Index("ix_audit_ts_desc", AuditLog.ts.desc())


class Pin(Base):
    """A miner the operator pinned to the top of the leaderboard. Per-user
    (keyed by hotkey), server-side, persistent."""

    __tablename__ = "pins"
    __table_args__ = (UniqueConstraint("hotkey", "miner_uid", name="uq_pin_hotkey_uid"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    hotkey: Mapped[str] = mapped_column(String(64), index=True)
    miner_uid: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Hardware(Base):
    """A miner server the operator registered (auto-added when they connect a VPS).

    Per-operator (keyed by hotkey), persistent. We store only connection METADATA
    (host/port/user/label/model) — never the SSH private key, which stays in memory
    (see app.hardware.keystore). Live metrics are fetched over SSH on demand for
    rows whose key is in memory; others read as offline until reconnected."""

    __tablename__ = "hardware"
    __table_args__ = (UniqueConstraint("hotkey", "host", "port", name="uq_hw_owner_host"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    hotkey: Mapped[str] = mapped_column(String(64), index=True)
    label: Mapped[str] = mapped_column(String(64))  # display "Miner ID", e.g. MINER-001
    model: Mapped[str | None] = mapped_column(String(128), nullable=True)
    host: Mapped[str] = mapped_column(String(255))
    port: Mapped[int] = mapped_column(Integer, default=22)
    user: Mapped[str] = mapped_column(String(64), default="connito")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CycleSnapshot(Base):
    """Per-cycle archive of one miner's standing, captured from the Connito API when a
    cycle completes. Lets us answer "what was the ranking/scores at cycle N" and how it
    moved over time — the public API only keeps a rolling window, so we persist our own.

    One row per (cycle, miner). The five validators' per-miner scores for that cycle are
    stored in `per_validator` (JSON, keyed by validator slot)."""

    __tablename__ = "cycle_snapshot"
    __table_args__ = (UniqueConstraint("cycle", "miner_uid", name="uq_cycle_miner"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    cycle: Mapped[int] = mapped_column(Integer, index=True)
    miner_uid: Mapped[int] = mapped_column(Integer, index=True)
    hotkey: Mapped[str] = mapped_column(String(64), index=True)
    rank: Mapped[int | None] = mapped_column(Integer, nullable=True)  # by chain weight, at capture
    chain_weight: Mapped[float | None] = mapped_column(nullable=True)
    incentive: Mapped[float | None] = mapped_column(nullable=True)
    val_loss_mean: Mapped[float | None] = mapped_column(nullable=True)
    score_mean: Mapped[float | None] = mapped_column(nullable=True)
    baseline_loss: Mapped[float | None] = mapped_column(nullable=True)
    cohort: Mapped[str | None] = mapped_column(String(8), nullable=True)
    # { "<slot>": {val_loss, score_avg, score_latest, weight_submitted, eval_status_code} }
    per_validator: Mapped[dict] = mapped_column(JSON, default=dict)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
