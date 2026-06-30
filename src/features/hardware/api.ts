import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendGet, backendPost, backendDelete } from '@/api/client';
import { backendEndpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import { env } from '@/config/env';
import type { HardwareCreate, HardwareItem, HardwareListResponse } from '@/api/types/hardware';

/** Registered miner servers + live SSH metrics. Login required; polls like control. */
export function useHardware(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.hardware,
    queryFn: ({ signal }) => backendGet<HardwareListResponse>(backendEndpoints.hardware, { signal }),
    enabled,
    refetchInterval: env.healthRefreshMs,
    retry: false,
  });
}

/** Register (or update) a miner server. Invalidates the list on success. */
export function useAddMiner() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: HardwareCreate) =>
      backendPost<HardwareItem>(backendEndpoints.hardware, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hardware }),
  });
}

/** Remove a registered miner server. */
export function useRemoveMiner() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => backendDelete<void>(backendEndpoints.hardwareItem(id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.hardware }),
  });
}
