#!/usr/bin/env node
// Single-origin server for the Connito dashboard — a zero-dependency stand-in for the
// nginx config in deploy/nginx/connito.conf, for machines where nginx can't be installed.
//
// Mirrors the same routing on ONE port:
//   /assets/*, /  → static dist/ (SPA fallback to index.html)
//   /auth /control /audit /pins /healthz → 127.0.0.1:8080 (FastAPI backend)
//   /taostats/*   → https://api.taostats.io (+ Authorization header, kept server-side)
//
// Usage:
//   VITE_BACKEND_BASE_URL=/ npm run build           # build same-origin dist/
//   node deploy/serve-local.mjs                      # → http://localhost:8090
//
import http from 'node:http';
import https from 'node:https';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 8090);
const BACKEND = { host: '127.0.0.1', port: Number(process.env.BACKEND_PORT || 8080) };
const BACKEND_PREFIXES = ['/auth', '/control', '/audit', '/pins', '/healthz'];

// Taostats key: env first, else parse the project .env files (root .env holds the
// frontend/Taostats vars; apps/api/.env is the backend's). Same key nginx would inject.
function taostatsKey() {
  if (process.env.TAOSTATS_API_KEY) return process.env.TAOSTATS_API_KEY;
  for (const rel of ['.env', 'apps/api/.env']) {
    try {
      const m = readFileSync(join(ROOT, rel), 'utf8').match(/^TAOSTATS_API_KEY=(.*)$/m);
      if (m && m[1].trim()) return m[1].trim();
    } catch {
      /* file may not exist — try the next */
    }
  }
  return '';
}
const TAO_KEY = taostatsKey();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function proxy(req, res, opts, rewritePath) {
  const isTls = opts.protocol === 'https:';
  const lib = isTls ? https : http;
  const headers = { ...req.headers, host: opts.host };
  if (opts.authorization) headers['authorization'] = opts.authorization;
  const upstream = lib.request(
    {
      host: opts.host,
      port: opts.port ?? (isTls ? 443 : 80),
      method: req.method,
      path: rewritePath ?? req.url,
      headers,
      servername: isTls ? opts.host : undefined,
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', (err) => {
    res.writeHead(502, { 'content-type': 'text/plain' });
    res.end(`502 upstream error: ${err.message}\n`);
  });
  req.pipe(upstream);
}

async function serveStatic(req, res) {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let path = normalize(join(DIST, rel));
  if (!path.startsWith(DIST)) return send404(res); // path-traversal guard
  try {
    const s = await stat(path);
    if (s.isDirectory()) path = join(path, 'index.html');
  } catch {
    // SPA fallback: unknown non-asset path → index.html (client-side routing)
    if (rel.startsWith('/assets/')) return send404(res);
    path = join(DIST, 'index.html');
  }
  try {
    const body = await readFile(path);
    const isHtml = extname(path) === '.html';
    res.writeHead(200, {
      'content-type': MIME[extname(path)] || 'application/octet-stream',
      'cache-control': isHtml
        ? 'no-cache'
        : rel.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
    });
    res.end(body);
  } catch {
    send404(res);
  }
}

function send404(res) {
  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('404\n');
}

const server = http.createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;

  if (BACKEND_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))) {
    return proxy(req, res, { protocol: 'http:', host: BACKEND.host, port: BACKEND.port });
  }
  if (path.startsWith('/taostats/')) {
    return proxy(
      req,
      res,
      { protocol: 'https:', host: 'api.taostats.io', authorization: TAO_KEY },
      req.url.replace(/^\/taostats/, ''),
    );
  }
  return serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`connito single-origin server → http://localhost:${PORT}`);
  console.log(`  static    dist/        ${DIST}`);
  console.log(`  backend   ${BACKEND_PREFIXES.join(' ')} → 127.0.0.1:${BACKEND.port}`);
  console.log(`  taostats  /taostats/*  → api.taostats.io  (key ${TAO_KEY ? 'loaded' : 'MISSING'})`);
});
