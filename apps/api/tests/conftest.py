"""Test fixtures: in-memory async DB + ASGI client with a real JWT session."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.security import issue_token
from app.db.models import Base
from app.db.models import Session as SessionModel
from app.db.session import get_db
from app.main import create_app


@pytest_asyncio.fixture
async def engine():
    eng = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with eng.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield eng
    await eng.dispose()


@pytest_asyncio.fixture
async def session_factory(engine):
    return async_sessionmaker(engine, expire_on_commit=False)


@pytest_asyncio.fixture
async def client(session_factory):
    app = create_app()

    async def _get_db():
        async with session_factory() as s:
            try:
                yield s
                await s.commit()
            except Exception:
                await s.rollback()
                raise

    app.dependency_overrides[get_db] = _get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


@pytest_asyncio.fixture
async def auth_headers(session_factory) -> dict[str, str]:
    """Create a valid session row + JWT so guarded routes accept the request."""
    async with session_factory() as s:
        row = SessionModel(
            hotkey="5OperatorTestHotkey",
            expires_at=datetime.now(timezone.utc) + timedelta(hours=1),
        )
        s.add(row)
        await s.commit()
        await s.refresh(row)
        token, _ = issue_token("5OperatorTestHotkey", row.id)
    return {"Authorization": f"Bearer {token}"}
