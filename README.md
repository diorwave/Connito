# Connito · SN102 Dashboard (v1, read-only)

A dark, data-dense monitoring dashboard for **Bittensor Subnet 102 (Connito)** — a
decentralized MoE training subnet. Miners compete each cycle; validators score their
submissions; chain weight drives rewards. This app reads the team's public API and
presents miner standings, network health, and per-miner status/trends.

The frontend is **read-only**: leaderboard, miner history, and network health are read
directly from the public Connito API. **v2** adds a control plane on top — see below.

## v2: control backend (auth + SSH miner control)

The **Control** page is now a real, authenticated control surface backed by a new
FastAPI backend in [`apps/api/`](apps/api/). It does exactly two things: authenticate
the operator via wallet signature (sr25519 hotkey challenge → JWT) and run an
allow-listed set of actions (`restart_trainer`/`stop_trainer`/`start_trainer`/
`get_status`) on the miner over SSH (forced-command allow-list).

- **Reads stay on Connito.** The backend never proxies leaderboard/history/health — only
  control goes through it. The operator JWT is attached **only** to backend requests
  (`src/api/authToken.ts` + `backendRequest` in `src/api/client.ts`), never to Connito.
- **Layout.** The frontend stays at the repo root; the backend is in `apps/api/`;
  `docker-compose.yml` (root) brings up `postgres` + `api`. Full backend run/auth/SSH-
  hardening docs: **[apps/api/README.md](apps/api/README.md)**.
- **Frontend config.** Add `VITE_BACKEND_BASE_URL` (see `.env.example`); the Control page
  gates behind a wallet-signature login.

End-to-end: `docker-compose up` → `npm run dev` → open `/control` → sign in with your
hotkey → live trainer status → **Restart** executes via SSH → result + audit row appear.

## Run

```bash
npm install
npm run dev        # Vite dev server on http://localhost:5173
```

Other scripts:

```bash
npm run build      # tsc -b && vite build  → dist/
npm run preview    # serve the production build
npm run typecheck  # strict tsc, no emit
npm run lint       # eslint (no `any` allowed)
npm run format     # prettier
```

No env file is required — sane defaults live in [`src/config/env.ts`](src/config/env.ts).
To override, copy [`.env.example`](.env.example) to `.env`.

### Environment variables

| Variable                       | Default                          | Purpose                                  |
| ------------------------------ | -------------------------------- | ---------------------------------------- |
| `VITE_API_BASE_URL`            | `https://dashboard-api.connito.ai` | API base URL (or `/api` for a dev proxy) |
| `VITE_DEFAULT_MINER_UID`       | `156`                            | UID the "My Miner" page opens on         |
| `VITE_LEADERBOARD_REFRESH_MS`  | `15000`                          | Leaderboard / network poll interval      |
| `VITE_MINER_REFRESH_MS`        | `15000`                          | Per-miner status + history poll interval |
| `VITE_HEALTH_REFRESH_MS`       | `10000`                          | Control-plane liveness poll interval     |

## Pages

- **Leaderboard (`/`)** — full miner table (rank, uid, chain weight, score, Δloss,
  val_loss, decoded submission status, validator attribution), sortable, default sort
  by chain weight, polling every ~15s. Top strip shows phase, head block, round, and a
  network-health summary. Click any row to open that miner.
- **My Miner (`/miner/:uid`)** — current snapshot (rank, weights, losses, submission
  status, per-validator attribution breakdown, HF checkpoint) plus recharts trend charts
  for val_loss, score, and rank. Opens on `VITE_DEFAULT_MINER_UID`.
- **Control (`/control`)** — **skeleton only.** A live API connection indicator
  (reachable / unreachable / checking) backed by `/healthz`, read-only network &
  validator health, and clearly-marked placeholders where v2 controls land. No SSH,
  no commands, no auth.

## Architecture

```
src/
  api/          THE SEAM — all external data access
    client.ts     base fetch wrapper (the only module that calls fetch)
    endpoints.ts  versioned endpoint paths (v2/v3) in one place
    types/        TypeScript types derived from REAL responses
    samples/      saved real JSON from discovery (Step 0)
  app/          router (lazy pages), providers, TanStack Query client
  features/     one folder per feature — owns its query hooks, components, utils
    leaderboard/ miner/ network/ control/
  components/   SHARED, Connito-agnostic design system
    ui/ layout/ feedback/
  hooks/ lib/ config/ styles/ types/
```

### The `api/client.ts` seam

[`src/api/client.ts`](src/api/client.ts) is the **only** module in the app that touches
the network (`fetch`). Feature `api.ts` hooks and components call `apiGet()` — never
`fetch` directly. [`src/api/endpoints.ts`](src/api/endpoints.ts) holds every endpoint
path, versioned.

This is deliberate: when the future custom backend (FastAPI + wallet auth) replaces the
public API, you change the base URL in [`src/config/env.ts`](src/config/env.ts) and/or the
`apiGet` implementation — **no component or feature code changes**. A v2→v3 endpoint
migration is a one-line edit in `endpoints.ts`.

### Feature-folder convention

Each feature in [`src/features/`](src/features) owns its data hooks (`api.ts`), its
components, and its local utils — feature code stays inside its feature folder. A
component that knows nothing about Connito (Table, StatCard, StatusPill) lives in
[`src/components/ui/`](src/components/ui) and forms the design system; a component that
knows about leaderboards/miners lives in that feature. `lib/` is pure functions (no
React); `hooks/` is genuinely shared React hooks only.

Cross-feature note: the **miner** feature reuses the **leaderboard** feature's snapshot
(`useLeaderboard`) and row-derivation (`deriveRows`) on purpose — current miner status
*is* the leaderboard row, so there's a single source of truth for aggregation rather than
a duplicate path. When a future `GET /miner/{uid}` endpoint exists, only
`features/miner/api.ts` changes.

## What discovery (Step 0) found

Real responses were captured to [`src/api/samples/`](src/api/samples) and every type is
derived from them, not from assumptions.

**1. Leaderboard row & miner-history shapes.** The leaderboard is
`{ data: { subnet, phase, round, leaderboard[] }, meta }`. Notably there is **no
top-level rank / score / val_loss per miner** — those live per-validator in
`validator_metrics[]` and are aggregated for the table (see
[`features/leaderboard/utils/deriveRow.ts`](src/features/leaderboard/utils/deriveRow.ts)):
score = mean of `score_avg`, val_loss = mean of `val_loss`, Δloss = `baseline_loss −
val_loss`, submission status = the representative `eval_status_code`. Network rank is
derived client-side by sorting on chain weight.

Miner history (`/api/v2/miner/{uid}/history`) returns
`series[metric][validatorSlot] = [[unixSeconds, value | null], …]` — observed depth was
**15 points spanning ~24h, one per cycle** (`step_seconds == cycle_length_seconds`),
values nullable, available metrics `val_loss / score_latest / score_avg / rank /
rank_total`. The "My Miner" trends render exactly these; gaps are real (not interpolated)
and shallow history is shown as-is, never fabricated.

**2. CORS path: direct (no proxy).** The API returns `access-control-allow-origin: *` on
GET, so the browser calls `https://dashboard-api.connito.ai` directly from the dev server.
A commented-out dev proxy is left in [`vite.config.ts`](vite.config.ts) in case a future
origin tightens CORS.

**3. Deltas from the spec.**
- `eval-status-codes` is wrapped as `{ data: { codes }, meta }` and the codes (0=ok,
  1=non_finite_loss, … 99=unknown) are richer than a bare integer→string map. They are
  fetched once and cached forever; a static fallback in
  [`src/lib/codes.ts`](src/lib/codes.ts) covers first paint.
- The leaderboard is **not reliably sorted** and `chain_weight_stake_weighted` can be
  `null`, so all ordering and ranking happens client-side.
- The leaderboard `meta` already embeds `validator_health[]`, so per-validator health is
  available without a second call; `/api/v2/validator-status` adds vtrust and weight-set
  age, which the Control page merges in.
- The snapshot can be **stale** (`meta.stale` / `stale_reason`, e.g. missing validator
  shards); this is surfaced in the top bar and phase strip rather than hidden.

## Stack

React + Vite + TypeScript (strict, no `any`) · TanStack Query (polling) · React Router ·
Tailwind CSS · recharts · ESLint + Prettier.
