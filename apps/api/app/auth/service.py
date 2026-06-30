"""Auth core: nonce issuance, sr25519 verification, JWT issuance.

sr25519 verification uses `substrate-interface` (substrateinterface.Keypair),
which wraps the audited sr25519 bindings and handles SS58 decoding. Chosen lib.
"""

from __future__ import annotations

import secrets
import time

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core import errors
from app.core.security import issue_token
from app.db.models import Session as SessionModel


class NonceStore:
    """In-memory single-use nonce store with TTL. Sufficient for a solo backend;
    nonces are short-lived so loss on restart is harmless."""

    def __init__(self) -> None:
        self._nonces: dict[str, tuple[str, float]] = {}  # nonce -> (hotkey, expires_at)

    def issue(self, hotkey: str, ttl_seconds: int) -> tuple[str, int]:
        self._gc()
        nonce = f"connito-auth:{secrets.token_urlsafe(24)}"
        expires_at = int(time.time()) + ttl_seconds
        self._nonces[nonce] = (hotkey, float(expires_at))
        return nonce, expires_at

    def validate(self, nonce: str, hotkey: str) -> bool:
        """Check validity for this hotkey WITHOUT consuming. Lets a later step (the
        signature check) fail without burning a legitimate nonce, so the operator can
        re-sign the SAME challenge and retry. Expired nonces are dropped on access."""
        self._gc()
        entry = self._nonces.get(nonce)
        if entry is None:
            return False
        bound_hotkey, expires_at = entry
        if bound_hotkey != hotkey:
            return False
        if time.time() > expires_at:
            self._nonces.pop(nonce, None)
            return False
        return True

    def consume(self, nonce: str, hotkey: str) -> bool:
        """Validate + single-use consume. Returns True iff valid for this hotkey.

        Only a valid match consumes the nonce — a wrong-hotkey attempt must not burn
        a legitimate nonce. Expired nonces are dropped on access."""
        if not self.validate(nonce, hotkey):
            return False
        self._nonces.pop(nonce, None)  # consume on success
        return True

    def _gc(self) -> None:
        now = time.time()
        for nonce in [n for n, (_, exp) in self._nonces.items() if exp < now]:
            self._nonces.pop(nonce, None)


# Process-wide store (single backend instance).
nonce_store = NonceStore()


def verify_sr25519(hotkey_ss58: str, message: str, signature_hex: str) -> bool:
    """Verify an sr25519 signature of `message` against the SS58 hotkey."""
    from substrateinterface import Keypair  # lazy import keeps test collection light

    s = get_settings()
    try:
        keypair = Keypair(ss58_address=hotkey_ss58, ss58_format=s.ss58_format)
        return bool(keypair.verify(message.encode("utf-8"), signature_hex))
    except Exception:
        # Malformed address/signature ⇒ verification fails, never raises out.
        return False


def issue_challenge(hotkey: str) -> tuple[str, int]:
    s = get_settings()
    return nonce_store.issue(hotkey, s.challenge_ttl_seconds)


async def verify_and_issue(
    db: AsyncSession, hotkey: str, nonce: str, signature: str
) -> tuple[str, int]:
    """Run the full verify flow and return (jwt, expires_at). Raises ApiError on failure."""
    s = get_settings()

    # 1. Operator allow-list (v2 simplification for the live metagraph check).
    if not s.is_hotkey_allowed(hotkey):
        raise errors.forbidden("Hotkey is not an authorized operator")

    # 2. Nonce must be valid for this hotkey (peek only — do NOT consume yet, so a
    #    wrong signature below doesn't burn a legitimate nonce; the operator can re-sign
    #    the same challenge and retry).
    if not nonce_store.validate(nonce, hotkey):
        raise errors.bad_request("invalid_nonce", "Nonce is unknown, expired, or already used")

    # 3. Real sr25519 signature check of the nonce — exactly nonce.encode("utf-8"),
    #    the same bytes the headless sign_challenge.py script signs.
    if not verify_sr25519(hotkey, nonce, signature):
        raise errors.unauthorized("Signature verification failed")

    # 4. Everything checks out — burn the nonce now (single-use), then issue the JWT.
    nonce_store.consume(nonce, hotkey)

    # 4. Persist a session row, then issue a JWT bound to it.
    session = SessionModel(
        hotkey=hotkey,
        expires_at=_aware_expiry(s.jwt_expiry_seconds),
    )
    db.add(session)
    await db.flush()  # populate session.id

    token, exp = issue_token(hotkey=hotkey, session_id=session.id)
    return token, exp


def _aware_expiry(seconds: int):
    from datetime import datetime, timedelta, timezone

    return datetime.now(timezone.utc) + timedelta(seconds=seconds)
