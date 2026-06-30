#!/usr/bin/env bash
# Run DB migrations, then start the API. Postgres readiness is handled by the
# compose healthcheck (api depends_on: condition: service_healthy).
set -euo pipefail

echo "[entrypoint] running alembic migrations…"
alembic upgrade head

BIND="${BACKEND_BIND:-0.0.0.0:8080}"
HOST="${BIND%%:*}"
PORT="${BIND##*:}"

echo "[entrypoint] starting uvicorn on ${HOST}:${PORT}…"
exec uvicorn app.main:app --host "${HOST}" --port "${PORT}"
