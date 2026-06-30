"""pins (per-user, server-side)

Revision ID: 0002_pins
Revises: 0001_initial
Create Date: 2026-06-24
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0002_pins"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pins",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("hotkey", sa.String(length=64), nullable=False),
        sa.Column("miner_uid", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("hotkey", "miner_uid", name="uq_pin_hotkey_uid"),
    )
    op.create_index("ix_pins_hotkey", "pins", ["hotkey"])


def downgrade() -> None:
    op.drop_table("pins")
