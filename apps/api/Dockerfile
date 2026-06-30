FROM python:3.11-slim

# System deps for asyncpg/substrate-interface builds kept minimal; slim images
# generally have wheels available for these on linux/amd64.
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /srv/app

# Install dependencies first for layer caching.
COPY pyproject.toml ./
RUN pip install --upgrade pip && pip install .

# App source.
COPY app ./app
COPY alembic.ini ./alembic.ini
COPY scripts ./scripts
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 8080

# No secrets baked in — key + JWT secret are injected at runtime (env / mounted file).
ENTRYPOINT ["docker-entrypoint.sh"]
