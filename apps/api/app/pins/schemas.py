"""Pins request schemas. The hotkey is taken from the session, never the body."""

from __future__ import annotations

from pydantic import BaseModel, Field


class PinRequest(BaseModel):
    miner_uid: int = Field(ge=0, description="Miner UID to pin")
