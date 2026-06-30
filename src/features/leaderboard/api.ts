import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import { env } from '@/config/env';
import { SUBNET_NETUID } from '@/config/constants';
import type { LeaderboardResponse } from '@/api/types/leaderboard';
import type { EvalStatusCodesResponse } from '@/api/types/codes';
import type { TaostatsMetagraphResponse } from '@/api/types/taostats';
import type { StatusCodeMap } from '@/lib/codes';

/** Leaderboard snapshot (phase, round, rows, validator health). Polls every ~15s. */
export function useLeaderboard() {
  return useQuery({
    queryKey: queryKeys.leaderboard,
    queryFn: ({ signal }) => apiGet<LeaderboardResponse>(endpoints.leaderboard, { signal }),
    refetchInterval: env.leaderboardRefreshMs,
  });
}

/**
 * SN102 on-chain metagraph from Taostats — the source of truth for leaderboard
 * rankings and indicators (incentive, trust, consensus, dividends, immunity).
 * Returns the neuron list. Called through the same-origin `/taostats` dev proxy,
 * which injects the API key. `retry: false` so a missing key fails fast.
 */
/**
 * On-chain immunity status per miner UID, from the Taostats metagraph (the
 * Connito API doesn't expose registration/immunity). Returns Map<uid, immune>.
 * Polled slowly (Taostats is rate-limited; immunity changes on the immunity_period
 * scale). Fails soft: without a key the query errors and deriveRows falls back to
 * a local heuristic.
 */
export function useImmunity() {
  return useQuery({
    queryKey: queryKeys.immunity,
    queryFn: ({ signal }) =>
      apiGet<TaostatsMetagraphResponse>(endpoints.taostatsMetagraph(SUBNET_NETUID), {
        signal,
        baseUrl: '',
      }),
    select: (res) => new Map(res.data.map((n) => [n.uid, n.is_immunity_period])),
    refetchInterval: 60_000,
    staleTime: 55_000,
    retry: false,
  });
}

/**
 * eval-status integer→label map. Reference data: fetched once and cached
 * forever (never refetched, never garbage-collected). Returns the inner map.
 */
export function useStatusCodes() {
  return useQuery({
    queryKey: queryKeys.statusCodes,
    queryFn: ({ signal }) => apiGet<EvalStatusCodesResponse>(endpoints.evalStatusCodes, { signal }),
    select: (res): StatusCodeMap => res.data.codes,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchInterval: false,
    refetchOnMount: false,
  });
}
