"""FastAPI app: router includes, CORS, lifespan. The browser talks ONLY here;
this backend talks to the miner over SSH. Reads (leaderboard/history/network) stay
on the Connito public API via the frontend and are NOT proxied here."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.audit.router import router as audit_router
from app.auth.router import router as auth_router
from app.config import get_settings
from app.control.router import router as control_router
from app.core.errors import install_error_handlers
from app.core.logging import setup_logging
from app.cycles.poller import run_capture_loop
from app.cycles.router import router as cycles_router
from app.db.session import init_models
from app.hardware.router import router as hardware_router
from app.pins.router import router as pins_router


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Dev convenience: ensure tables exist. Production uses Alembic (see migrations/).
    await init_models()

    # Background cycle archiver — persists per-cycle, per-validator scores over time.
    settings = get_settings()
    capture_task: asyncio.Task | None = None
    if settings.cycle_capture_enabled:
        capture_task = asyncio.create_task(run_capture_loop())

    try:
        yield
    finally:
        if capture_task is not None:
            capture_task.cancel()
            try:
                await capture_task
            except asyncio.CancelledError:
                pass


def create_app() -> FastAPI:
    setup_logging()
    settings = get_settings()
    app = FastAPI(
        title="Connito SN102 Control API",
        version="2.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,  # auth is a bearer token, not cookies
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    install_error_handlers(app)

    @app.get("/healthz", tags=["meta"])
    async def healthz() -> dict:
        return {"status": "ok"}

    app.include_router(auth_router)
    app.include_router(control_router)
    app.include_router(audit_router)
    app.include_router(pins_router)
    app.include_router(hardware_router)
    app.include_router(cycles_router)
    return app


app = create_app()
