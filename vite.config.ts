import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// The Connito public API is proxied in dev via `/connito/*` (set VITE_API_BASE_URL=
// /connito). This makes browser calls same-origin, so the app never depends on the
// upstream sending CORS headers — and upstream errors surface as clean HTTP statuses
// instead of misleading "CORS policy" failures. In production a real reverse proxy
// (or the backend) plays this role.
//
// Taostats is proxied too: its API needs an `Authorization` key that must NOT ship in
// the browser bundle. The dev proxy below injects `TAOSTATS_API_KEY` (a non-VITE_ env
// var, so it stays server-side) into requests to `/taostats/*`.
export default defineConfig(({ mode }) => {
  // Load ALL env vars (including non-VITE_-prefixed) so we can read the key here.
  const env = loadEnv(mode, process.cwd(), '');
  const taostatsKey = env.TAOSTATS_API_KEY;

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy: {
        // Connito read API — strip the /connito prefix and forward to the upstream.
        '/connito': {
          target: 'https://dashboard-api.connito.ai',
          changeOrigin: true,
          secure: true,
          rewrite: (path) => path.replace(/^\/connito/, ''),
        },
        '/taostats': {
          target: 'https://api.taostats.io',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/taostats/, ''),
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              if (taostatsKey) proxyReq.setHeader('Authorization', taostatsKey);
            });
          },
        },
      },
    },
  };
});
