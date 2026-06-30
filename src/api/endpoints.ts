/**
 * Versioned endpoint paths — the ONE place API routes are declared.
 * A v2→v3 migration or a cut-over to a future custom backend is a single-file
 * change here (paths) plus, if the origin changes, src/config/env.ts (base URL).
 *
 * v3 is the source of truth; v2 is used only where v3 has no equivalent.
 */
export const endpoints = {
  // v3 — primary
  leaderboard: '/api/v3/leaderboard',
  networkHealth: '/api/v3/network-health',
  evalStatusCodes: '/api/v3/eval-status-codes',

  // v2 — no v3 equivalent yet
  minerHistory: (uid: string | number) => `/api/v2/miner/${uid}/history`,
  validatorStatus: '/api/v2/validator-status',

  // liveness
  healthz: '/healthz',

  // Taostats on-chain data (immunity), via the same-origin `/taostats` dev proxy
  // that injects the API key. Use with apiGet's `baseUrl: ''` option.
  taostatsMetagraph: (netuid: number) =>
    `/taostats/api/metagraph/latest/v1?netuid=${netuid}&limit=512`,
} as const;

/** v2 control BACKEND paths (auth header attached by backendRequest only). */
export const backendEndpoints = {
  authChallenge: '/auth/challenge',
  authVerify: '/auth/verify',
  authSession: '/auth/session',
  controlStatus: '/control/status',
  controlAction: (action: string) => `/control/${action}`,
  controlConnection: '/control/connection',
  controlLogs: '/control/logs',
  audit: '/audit',
  pins: '/pins',
  pinItem: (uid: number) => `/pins/${uid}`,
  hardware: '/hardware',
  hardwareItem: (id: string) => `/hardware/${id}`,
  cycles: '/cycles',
  cyclesMiner: (uid: string | number) => `/cycles/miner/${uid}`,
} as const;
