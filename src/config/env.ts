/**
 * The single, typed, validated entry point for `import.meta.env`.
 * Nothing else in the app reads `import.meta.env` directly — this keeps env
 * access auditable and lets defaults live in one place.
 */

function str(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  return v && v.length > 0 ? v : fallback;
}

function int(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const env = {
  /** Base URL for Connito read API calls. Trailing slash stripped for consistent joins. */
  apiBaseUrl: str(import.meta.env.VITE_API_BASE_URL, 'https://dashboard-api.connito.ai').replace(
    /\/+$/,
    '',
  ),

  /** Base URL for the v2 control backend (auth + SSH control). Trailing slash stripped. */
  backendBaseUrl: str(import.meta.env.VITE_BACKEND_BASE_URL, 'http://localhost:8080').replace(
    /\/+$/,
    '',
  ),

  /** UID the "My Miner" page opens on when none is supplied in the URL. */
  defaultMinerUid: str(import.meta.env.VITE_DEFAULT_MINER_UID, '156'),

  /** Polling cadences (ms). */
  leaderboardRefreshMs: int(import.meta.env.VITE_LEADERBOARD_REFRESH_MS, 15_000),
  minerRefreshMs: int(import.meta.env.VITE_MINER_REFRESH_MS, 15_000),
  healthRefreshMs: int(import.meta.env.VITE_HEALTH_REFRESH_MS, 10_000),
} as const;
