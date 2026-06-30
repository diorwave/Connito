"""JWT issue/validate helpers. The only place tokens are encoded/decoded."""

from __future__ import annotations

import time
from dataclasses import dataclass

import jwt

from app.config import get_settings


@dataclass(frozen=True)
class TokenClaims:
    hotkey: str
    session_id: str
    issued_at: int
    expires_at: int


def issue_token(hotkey: str, session_id: str) -> tuple[str, int]:
    """Return (jwt, expires_at_epoch) bound to the operator hotkey + session id."""
    s = get_settings()
    now = int(time.time())
    exp = now + s.jwt_expiry_seconds
    payload = {"sub": hotkey, "sid": session_id, "iat": now, "exp": exp}
    token = jwt.encode(payload, s.jwt_secret, algorithm=s.jwt_algorithm)
    return token, exp


def decode_token(token: str) -> TokenClaims:
    """Decode + verify a JWT. Raises jwt exceptions on invalid/expired tokens."""
    s = get_settings()
    data = jwt.decode(token, s.jwt_secret, algorithms=[s.jwt_algorithm])
    return TokenClaims(
        hotkey=data["sub"],
        session_id=data["sid"],
        issued_at=int(data["iat"]),
        expires_at=int(data["exp"]),
    )
