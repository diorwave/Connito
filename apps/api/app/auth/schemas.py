"""Auth request/response schemas — strict, no loose dicts on the wire."""

from __future__ import annotations

from pydantic import BaseModel, Field


class ChallengeRequest(BaseModel):
    hotkey: str = Field(min_length=47, max_length=49, description="SS58 hotkey address")


class ChallengeResponse(BaseModel):
    nonce: str
    expires_at: int  # epoch seconds
    # The exact message the operator must sign (the nonce, verbatim).
    message: str


class VerifyRequest(BaseModel):
    hotkey: str = Field(min_length=47, max_length=49)
    nonce: str
    signature: str = Field(description="0x-prefixed hex sr25519 signature of the nonce")


class VerifyResponse(BaseModel):
    token: str
    expires_at: int
    hotkey: str


class SessionInfo(BaseModel):
    hotkey: str
    session_id: str
    expires_at: int
