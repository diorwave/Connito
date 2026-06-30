import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import { env } from '@/config/env';
import { useLeaderboard } from '@/features/leaderboard/api';
import type { MinerHistoryResponse } from '@/api/types/miner';
import type { LeaderboardRow, PhaseInfo, RoundInfo } from '@/api/types/leaderboard';

/**
 * Per-miner time series. Step 0 showed ~15 points spanning 24h (one per cycle),
 * series split per validator slot, values nullable. Polls with the miner cadence.
 */
export function useMinerHistory(uid: string) {
  return useQuery({
    queryKey: queryKeys.minerHistory(uid),
    queryFn: ({ signal }) => apiGet<MinerHistoryResponse>(endpoints.minerHistory(uid), { signal }),
    refetchInterval: env.minerRefreshMs,
    enabled: uid.length > 0,
  });
}

export interface MinerStatus {
  row: LeaderboardRow | null;
  phase: PhaseInfo | null;
  round: RoundInfo | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
}

/**
 * Current miner status. There is no dedicated per-miner status endpoint in v1 —
 * the "current" snapshot comes from the leaderboard response (find row by uid).
 * Surfacing it via this hook keeps the seam clean: if a future backend adds
 * GET /miner/{uid}, only this hook changes.
 */
export function useMinerStatus(uid: string): MinerStatus {
  const { data, isLoading, isError, error, refetch } = useLeaderboard();

  const row = useMemo(() => {
    if (!data) return null;
    const n = Number(uid);
    return data.data.leaderboard.find((r) => r.uid === n) ?? null;
  }, [data, uid]);

  return {
    row,
    phase: data?.data.phase ?? null,
    round: data?.data.round ?? null,
    isLoading,
    isError,
    error,
    refetch: () => void refetch(),
  };
}
