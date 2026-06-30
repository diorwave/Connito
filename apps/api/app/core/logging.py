"""Lightweight logging setup for the app's own loggers (the `connito.*` tree).

We attach our own stderr handler with propagate=False so these lines ALWAYS show in
the uvicorn terminal regardless of uvicorn's log config — handy for live SSH debugging.
Set DEBUG_SSH=1 to also turn on asyncssh's verbose transport/auth logging.
"""

from __future__ import annotations

import logging
import os
import sys
from collections import deque
from typing import Any

_CONFIGURED = False

# In-memory ring buffer of recent app log records, surfaced to the UI "console".
LOG_BUFFER: deque[dict[str, Any]] = deque(maxlen=500)
_SEQ = 0


class _BufferHandler(logging.Handler):
    """Append each `connito.*` record to LOG_BUFFER for the in-app terminal."""

    def emit(self, record: logging.LogRecord) -> None:
        global _SEQ
        try:
            _SEQ += 1
            LOG_BUFFER.append(
                {
                    "seq": _SEQ,
                    "ts": record.created,
                    "level": record.levelname,
                    "name": record.name.removeprefix("connito."),
                    "message": record.getMessage(),
                }
            )
        except Exception:  # never let logging crash the request
            pass


def recent_logs(limit: int = 200, after_seq: int | None = None) -> list[dict[str, Any]]:
    """Most recent buffered log lines (optionally only those newer than after_seq)."""
    items = list(LOG_BUFFER)
    if after_seq is not None:
        items = [x for x in items if x["seq"] > after_seq]
    return items[-limit:]


def setup_logging() -> None:
    global _CONFIGURED
    if _CONFIGURED:
        return
    _CONFIGURED = True

    logger = logging.getLogger("connito")
    logger.setLevel(logging.DEBUG)
    logger.propagate = False
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stderr)
        handler.setFormatter(
            logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s", "%H:%M:%S")
        )
        logger.addHandler(handler)
        logger.addHandler(_BufferHandler())  # feed the in-app console

    # Opt-in deep SSH tracing (connection, auth, channel) from the asyncssh library.
    if os.environ.get("DEBUG_SSH") in ("1", "true", "True"):
        asyncssh_log = logging.getLogger("asyncssh")
        asyncssh_log.setLevel(logging.DEBUG)
        if not asyncssh_log.handlers:
            h = logging.StreamHandler(sys.stderr)
            h.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] asyncssh: %(message)s", "%H:%M:%S"))
            asyncssh_log.addHandler(h)
        asyncssh_log.propagate = False


def get_logger(name: str) -> logging.Logger:
    """Return a `connito.<name>` child logger (handler attached on the parent)."""
    return logging.getLogger(f"connito.{name}")
