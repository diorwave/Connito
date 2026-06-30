# Serving Connito behind nginx (single origin)

Put nginx in front so the **frontend and backend share one origin**. Benefits:

- **No CORS** — the browser only ever talks to nginx.
- The **Taostats API key stays server-side** (injected by nginx, never shipped to the browser).
- One URL to share; TLS terminates in one place.

```
browser ──▶ nginx :80
              ├─ /                       → static dist/ (SPA, index.html fallback)
              ├─ /assets/*               → static dist/assets (cached 1y)
              ├─ /auth|/control|/audit|/pins|/healthz → 127.0.0.1:8080 (FastAPI)
              └─ /taostats/*             → api.taostats.io (+ Authorization header)
            (Connito read API → dashboard-api.connito.ai, called directly by the browser)
```

## 1. Build the frontend for same-origin

The backend must be addressed by **relative** paths so it resolves to nginx's origin:

```bash
cd /home/dev/development/bittensor/dashboard/connito
VITE_BACKEND_BASE_URL=/ npm run build      # → dist/
```

(`VITE_BACKEND_BASE_URL=/` makes `backendBaseUrl` empty, so calls go to `/auth`, `/pins`, … same-origin.)

## 2. Run the backend on localhost:8080

```bash
cd apps/api
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080
# (production: run it under systemd or `gunicorn -k uvicorn.workers.UvicornWorker`)
```

With nginx terminating the browser side, you can also **drop CORS** from the backend
entirely (set `CORS_ORIGINS=[]`), since requests are now same-origin.

## 3. Install the nginx site

```bash
sudo cp deploy/nginx/connito.conf /etc/nginx/sites-available/connito
sudo ln -sf /etc/nginx/sites-available/connito /etc/nginx/sites-enabled/connito
# paste your Taostats key into the config:
sudo sed -i "s/__TAOSTATS_API_KEY__/$(grep '^TAOSTATS_API_KEY=' apps/api/../../.env | cut -d= -f2-)/" /etc/nginx/sites-available/connito
sudo nginx -t && sudo systemctl reload nginx
```

Edit `root` (path to `dist/`) and `server_name` (your domain) in the config first.
For HTTPS, run `sudo certbot --nginx -d your.domain` after this.

## Try it now without nginx (sandbox stand-in)

This repo includes `deploy/serve-local.mjs` — a tiny zero-dependency Node server that
mirrors the nginx routing above (static `dist/` + the same proxies) on one port, for
machines where you can't install nginx:

```bash
VITE_BACKEND_BASE_URL=/ npm run build           # build same-origin dist/
( cd apps/api && .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080 & )
node deploy/serve-local.mjs                      # → http://localhost:8090

curl -s localhost:8090/healthz                   # backend, via the proxy
curl -sI localhost:8090/                         # frontend index.html, same origin
```

It reads `TAOSTATS_API_KEY` from the environment (or `apps/api/.env`) for the
`/taostats` proxy, exactly like the nginx `Authorization` header.
