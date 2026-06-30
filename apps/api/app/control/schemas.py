"""Control request/response schemas."""

from __future__ import annotations

from pydantic import BaseModel, Field

from app.control.actions import ControlAction


class ConnectionRequest(BaseModel):
    """Operator-supplied VPS connection (entered after auth). The private key is
    held in memory only and never persisted/logged."""

    host: str = Field(min_length=1, description="VPS IP or hostname")
    port: int = Field(default=22, ge=1, le=65535)
    user: str = Field(min_length=1, default="connito")
    private_key: str = Field(min_length=1, description="Unencrypted PEM/OpenSSH private key")
    host_key: str | None = Field(
        default=None,
        description="Optional OpenSSH host public key line for strict checking; omit for TOFU",
    )


class ConnectionInfo(BaseModel):
    configured: bool
    host: str | None = None
    port: int | None = None
    user: str | None = None
    host_key_pinned: bool = False


class ControlResult(BaseModel):
    action: ControlAction
    status: str  # DONE | FAILED
    exit_code: int | None = None
    output: str | None = None
    error: str | None = None
    audit_id: str


class StatusReport(BaseModel):
    """Parsed result of GET_STATUS, used for the live indicator."""

    reachable: bool
    trainer_up: bool | None = None
    raw: str | None = None  # whatever the status script printed
    error: str | None = None


class LogLine(BaseModel):
    seq: int
    ts: float  # epoch seconds
    level: str  # INFO | WARNING | ...
    name: str  # e.g. "ssh.metrics"
    message: str


class LogsResponse(BaseModel):
    lines: list[LogLine]
