import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import { env } from '@/config/env';
import type { NetworkHealthResponse, ValidatorStatusResponse } from '@/api/types/network-health';

/** Network-wide counters. Polls with the leaderboard cadence. */
export function useNetworkHealth() {
  return useQuery({
    queryKey: queryKeys.networkHealth,
    queryFn: ({ signal }) => apiGet<NetworkHealthResponse>(endpoints.networkHealth, { signal }),
    refetchInterval: env.leaderboardRefreshMs,
  });
}

/** Per-validator slot status (v2). */
export function useValidatorStatus() {
  return useQuery({
    queryKey: queryKeys.validatorStatus,
    queryFn: ({ signal }) => apiGet<ValidatorStatusResponse>(endpoints.validatorStatus, { signal }),
    select: (res) => res.data,
    refetchInterval: env.leaderboardRefreshMs,
  });
}
