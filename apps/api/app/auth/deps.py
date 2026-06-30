"""get_current_session — JWT guard applied to every control/audit route."""

from __future__ import annotations

from typing import Annotated

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import errors
from app.core.security import TokenClaims, decode_token
from app.db.models import Session as SessionModel
from app.db.session import get_db

_bearer = HTTPBearer(auto_error=False)


async def get_current_session(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    db: Annotated[AsyncSession, Depends(get_db)],
) -> TokenClaims:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise errors.unauthorized()

    try:
        claims = decode_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise errors.unauthorized("Token expired")
    except jwt.PyJWTError:
        raise errors.unauthorized("Invalid token")

    # Cross-check the session row still exists and isn't revoked.
    row = await db.get(SessionModel, claims.session_id)
    if row is None or row.revoked:
        raise errors.unauthorized("Session is no longer valid")

    return claims


# Re-export a select helper for any callers that need the full row.
def _session_query(session_id: str):
    return select(SessionModel).where(SessionModel.id == session_id)
