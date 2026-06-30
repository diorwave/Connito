/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEFAULT_MINER_UID?: string;
  readonly VITE_LEADERBOARD_REFRESH_MS?: string;
  readonly VITE_MINER_REFRESH_MS?: string;
  readonly VITE_HEALTH_REFRESH_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
