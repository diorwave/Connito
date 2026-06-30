"""Typed settings — the ONE place env is read (mirrors the frontend's config/env.ts)."""

from __future__ import annotations

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Database (runs locally) ---
    # Default is a local SQLite file (zero-setup). For Postgres use
    # postgresql+asyncpg://user:pass@host:5432/db.
    database_url: str = Field(
        default="sqlite+aiosqlite:///./connito.db",
        description="Async SQLAlchemy URL.",
    )

    # --- Auth / JWT ---
    jwt_secret: str = Field(default="dev-insecure-change-me", min_length=8)
    jwt_expiry_seconds: int = 3600
    jwt_algorithm: str = "HS256"
    challenge_ttl_seconds: int = 120  # nonce lifetime, single-use

    # ss58 address format for hotkeys (Bittensor uses 42).
    ss58_format: int = 42

    # Operator allow-list. v2 simplification: instead of a live metagraph check we
    # gate on an explicit set of permitted hotkeys (this is a solo system). The
    # sr25519 signature verification is still real. Empty ⇒ deny all (fail closed);
    # a single "*" entry ⇒ admit any hotkey (signature still verified).
    allowed_hotkeys: list[str] = Field(default_factory=list)

    # --- SSH control plane ---
    # The VPS host/user/key are NOT configured here — the operator supplies them
    # after auth via PUT /control/connection (held in memory, per session). Only
    # the connect timeout is a server setting.
    ssh_timeout_seconds: int = 20

    # --- Cycle archiver ---
    # Polls the public Connito API and persists a per-cycle snapshot of every miner's
    # per-validator scores + derived rank, so historical standing is queryable.
    connito_api_base_url: str = "https://dashboard-api.connito.ai"
    cycle_capture_enabled: bool = True
    cycle_poll_seconds: int = 300  # cycles are ~hours long; 5 min is ample to catch new ones

    # --- Server / CORS ---
    backend_bind: str = "0.0.0.0:8080"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    def is_hotkey_allowed(self, hotkey: str) -> bool:
        return "*" in self.allowed_hotkeys or hotkey in self.allowed_hotkeys


@lru_cache
def get_settings() -> Settings:
    return Settings()
