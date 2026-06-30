"""Auth routes: challenge -> sign -> verify -> JWT."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import service
from app.auth.deps import get_current_session
from app.auth.schemas import (
    ChallengeRequest,
    ChallengeResponse,
    SessionInfo,
    VerifyRequest,
    VerifyResponse,
)
from app.core.security import TokenClaims
from app.db.session import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/challenge", response_model=ChallengeResponse)
async def challenge(req: ChallengeRequest) -> ChallengeResponse:
    nonce, expires_at = service.issue_challenge(req.hotkey)
    return ChallengeResponse(nonce=nonce, expires_at=expires_at, message=nonce)


@router.post("/verify", response_model=VerifyResponse)
async def verify(
    req: VerifyRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> VerifyResponse:
    token, expires_at = await service.verify_and_issue(db, req.hotkey, req.nonce, req.signature)
    return VerifyResponse(token=token, expires_at=expires_at, hotkey=req.hotkey)


@router.get("/session", response_model=SessionInfo)
async def session(
    claims: Annotated[TokenClaims, Depends(get_current_session)],
) -> SessionInfo:
    """Echo the current session — used by the frontend to validate a stored JWT."""
    return SessionInfo(
        hotkey=claims.hotkey, session_id=claims.session_id, expires_at=claims.expires_at
    )
