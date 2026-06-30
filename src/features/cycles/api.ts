import { useQuery } from '@tanstack/react-query';
import { backendGet } from '@/api/client';
import { backendEndpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import type { CyclesIndex, MinerCycleSeries } from '@/api/types/cycles';

/** Which cycles our backend has archived. Public (no auth). */
export function useCyclesIndex(enabled = true) {
  return useQuery({
    queryKey: queryKeys.cycles,
    queryFn: ({ signal }) => backendGet<CyclesIndex>(backendEndpoints.cycles, { signal }),
    enabled,
    refetchInterval: 60_000,
    retry: false,
  });
}

/** A miner's archived per-cycle standing (rank/scores), ascending by cycle. */
export function useMinerCycleSeries(uid: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.cyclesMiner(uid),
    queryFn: ({ signal }) =>
      backendGet<MinerCycleSeries>(backendEndpoints.cyclesMiner(uid), { signal }),
    enabled: enabled && uid.length > 0,
    refetchInterval: 60_000,
    retry: false,
  });
}
