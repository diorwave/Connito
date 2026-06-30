# Connito SN102 Control API (v2 backend)

The v2 backend does exactly two jobs: **authenticate the operator** (wallet signature →
JWT) and **execute an allow-listed set of control actions on the miner over SSH**.

It is deliberately tight and **single-operator**. Reads (leaderboard, miner history,
network health) are **NOT** here — the frontend reads those directly from the public
Connito API. Only control goes through this backend.

```
browser ──(JWT)──> this backend ──(operator's SSH key, forced command)──> VPS/miner
browser ───────────────────────> Connito public API   (reads only, no JWT)
```

**Operating model (v2.1):** the operator owns the VPS. After signing in they enter the
**VPS IP + a dedicated SSH private key** in the UI (`PUT /control/connection`). The
backend holds this **in memory, per session** — never persisted to the DB, logs, or
disk; dropped on disconnect / sign-out / restart. The **database runs locally** (SQLite
by default).

## Stack / choices (as required by the spec to report)
- **FastAPI** + **SQLAlchemy (async)** + **asyncpg** + **Alembic**, **PostgreSQL**.
- **sr25519 verification lib: `substrate-interface`** (`substrateinterface.Keypair.verify`),
  which wraps the audited sr25519 bindings and handles SS58 decoding.
- **SSH: `asyncssh`** — dedicated key only, strict `known_hosts`, no password fallback.
- **Operator gating: env `ALLOWED_HOTKEYS` allow-list** (the documented v2 simplification
  in place of a live metagraph query — this is a solo system). **Signature verification is
  always real.** To switch to a live metagraph check later, replace `is_hotkey_allowed`.

## Layout note
The v1 frontend stays at the repo root (moving it under `apps/web/` was disruptive);
the backend lives in `apps/api/`. `docker-compose.yml` at the repo root brings up
`postgres` + `api`.

## Run

### Docker (Postgres variant)
```bash
cd apps/api && cp .env.example .env       # set JWT_SECRET + ALLOWED_HOTKEYS
cd ../.. && docker-compose up --build      # postgres + api (api on :8080)
```
The api entrypoint runs `alembic upgrade head` then `uvicorn`. No SSH key mount is
needed — the operator supplies the VPS key in the UI. (For a pure-local DB, skip compose
and use the local-dev steps below with the default SQLite URL.)

### Local (dev) — local DB, no Postgres needed
```bash
cd apps/api
python -m venv .venv && . .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env                       # DATABASE_URL defaults to local SQLite
uvicorn app.main:app --reload --port 8080  # tables auto-create on startup
```
The default `DATABASE_URL=sqlite+aiosqlite:///./connito.db` runs the DB locally with
zero setup. For Postgres, set `DATABASE_URL=postgresql+asyncpg://…` and run
`alembic upgrade head`.

### Tests
```bash
cd apps/api && pip install -e ".[dev]" && pytest
```
Covers: sr25519 verify (valid/invalid/tampered/garbage) + nonce lifecycle
(single-use/expired/unknown); action-enum validation (rejects unknown actions,
excludes `set_hyperparameter`); and that the **SSH layer is never reached with
unvalidated input** (unknown action → 400 before any SSH; unauthenticated → 401).

## Two keys, two jobs (don't conflate)
- **LOGIN = your Bittensor HOTKEY signature.** Proves *who* you are to the backend;
  issues a JWT session. The hotkey never connects to the miner.
- **SERVER CONNECTION = the backend's dedicated SSH KEY.** Proves the *backend* may reach
  the miner; used only after login, by the backend, on your behalf. The SSH key is never
  used for login. The `auth` module knows nothing about SSH; the `control` module knows
  nothing about hotkeys.

## Login flow (hotkey, headless — no browser extension)
1. `POST /auth/challenge { hotkey }` → `{ nonce, expires_at, message }`. Random,
   single-use nonce, ~2 min TTL (`CHALLENGE_TTL_SECONDS`).
2. Sign the nonce locally with your **btcli** hotkey, then paste the signature:
   ```bash
   python scripts/sign_challenge.py <wallet_name> <hotkey_name> "<message>"
   # prints your ss58 address (stderr) + 0x<signature> (stdout)
   ```
3. `POST /auth/verify { hotkey, nonce, signature }` →
   allow-list check → nonce consume (single-use) → **real sr25519 verify of
   `nonce.encode()`** → issue JWT bound to the hotkey + a persisted session row.

**Curve/bytes:** sign and verify both use **sr25519** over the exact bytes
`nonce.encode("utf-8")` (`keypair.sign(nonce.encode())` ↔
`Keypair(ss58_address=…).verify(nonce.encode(), signature)`).
4. Every `/control/*` and `/audit` route requires `Authorization: Bearer <jwt>`
   (`get_current_session` dependency, which also confirms the session row isn't revoked).

## Control execution (push / SSH)
`POST /control/{action}` where `{action}` is one of the fixed enum values:
`restart_trainer`, `stop_trainer`, `start_trainer`, `get_status`.
(`set_hyperparameter` / any config mutation is **out of scope for v2**.)

The operator first configures the VPS connection:
- `PUT /control/connection { host, port, user, private_key, host_key? }` — stored in
  memory for the session. `GET` returns `{configured, host, port, user, host_key_pinned}`
  (never the key); `DELETE` clears it.
- Host keys: if `host_key` is supplied it's verified strictly; otherwise **TOFU** — the
  key seen on first connect is pinned for the session and checked thereafter.

Action flow: **validate against the enum (before any SSH)** → require a configured
connection (else `409 no_connection`) → write a `PENDING` audit row → SSH to the
operator's host with their key, sending **only the fixed action token** (never a shell
string, never concatenated input) → capture result → transition the audit row to
`DONE`/`FAILED` → return a structured `ControlResult`.

`GET /control/status` runs `get_status` and reports `reachable` + `trainer_up` for the
live indicator.

## Miner-side hardening (the part that makes push safe)
The dashboard SSH key is bound to **`scripts/dashboard-cmd.sh`** via a forced command, so
the key can only ever run the allow-list — even if leaked.

1. **Generate a dedicated key for the dashboard only** (never reuse an existing key):
   ```bash
   ssh-keygen -t ed25519 -f dashboard_ed25519 -C "connito-dashboard" -N ""
   ```
   The **private** key is pasted into the dashboard's "Connect your VPS" form (held in
   memory per session, never persisted); the **public** key is bound on the VPS below.
2. **Install the forced-command script on the miner:**
   ```bash
   sudo install -m 0755 scripts/dashboard-cmd.sh /opt/dashboard-cmd.sh
   # configure manager + service (systemd|pm2|docker):
   echo 'MANAGER=systemd'                | sudo tee    /etc/default/dashboard-cmd
   echo 'TRAINER_SERVICE=connito-trainer'| sudo tee -a /etc/default/dashboard-cmd
   ```
3. **Bind the public key to the script** in the control user's `~/.ssh/authorized_keys`:
   ```
   command="/opt/dashboard-cmd.sh",no-port-forwarding,no-X11-forwarding,no-pty,no-agent-forwarding,from="<BACKEND_IP>" ssh-ed25519 AAAA...dashboard-key
   ```
4. **Firewall**: restrict the miner's inbound SSH to `<BACKEND_IP>` only.
5. **Pin the host key**: `ssh-keyscan -H <miner-host> > known_hosts` and mount it at
   `MINER_KNOWN_HOSTS` (the backend uses strict host-key checking).
6. **Verify a leaked key does nothing outside the allow-list:**
   ```bash
   ssh -i dashboard_ed25519 connito@miner "rm -rf /"        # -> rejected, exit 42, logged
   ssh -i dashboard_ed25519 connito@miner "get_status"      # -> only this works
   ```

## Pins (per-user, server-side)
A logged-in operator can pin miners to the top of the leaderboard. Pins are stored in
Postgres (`pins`: `hotkey, miner_uid, created_at`, unique per `(hotkey, miner_uid)`),
**keyed by the session hotkey** (never from the request body), so they follow the user
across browsers/devices and survive restarts. All routes require a session:
- `GET /pins` → `[uid, …]`
- `POST /pins { miner_uid }` → idempotent add, returns the updated list
- `DELETE /pins/{miner_uid}` → idempotent remove, returns the updated list

Pinning a uid that isn't in the current leaderboard is allowed (a competitor may drop
out and return); the frontend shows it as a placeholder row.

## Audit log
Postgres `audit_log` (`id, ts, hotkey, action, params, status, output, error`).
Append-only: a row is created `PENDING` and transitions once to `DONE`/`FAILED` on the
same request; rows are never updated otherwise or deleted. `GET /audit` (auth required)
returns recent entries, surfaced on the Control page.

## Env (`.env.example`)
`DATABASE_URL` (local SQLite by default), `JWT_SECRET, JWT_EXPIRY_SECONDS,
CHALLENGE_TTL_SECONDS, SS58_FORMAT, ALLOWED_HOTKEYS, SSH_TIMEOUT_SECONDS, BACKEND_BIND,
CORS_ORIGINS`. The **VPS host/user/SSH key are NOT here** — the operator enters them in
the UI after auth (held in memory per session). No secrets in code or image layers.

## End-to-end path
Run the API (`uvicorn` locally, or `docker-compose up`) → frontend `npm run dev`
(`VITE_BACKEND_BASE_URL=http://localhost:8080`) → open `/control` → **sign in** with
hotkey → **connect VPS** (IP + SSH key) → live trainer status appears → click **Restart**
→ executes via SSH through the forced-command script on your VPS → result + a new audit
row appear.
