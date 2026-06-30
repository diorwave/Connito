import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendGet, backendPost, backendDelete } from '@/api/client';
import { backendEndpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';

/** The current user's pinned miner UIDs (server-side, per hotkey). Login required. */
export function usePins(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.pins,
    queryFn: ({ signal }) => backendGet<number[]>(backendEndpoints.pins, { signal }),
    select: (arr) => new Set(arr),
    enabled,
    retry: false,
  });
}

/**
 * Toggle a pin with optimistic update + rollback. The mutation hits POST /pins to
 * pin or DELETE /pins/{uid} to unpin; the cache (a number[]) is updated immediately
 * and reconciled with the server response on settle.
 */
export function usePinToggle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ uid, pin }: { uid: number; pin: boolean }) =>
      pin
        ? backendPost<number[]>(backendEndpoints.pins, { miner_uid: uid })
        : backendDelete<number[]>(backendEndpoints.pinItem(uid)),
    onMutate: async ({ uid, pin }) => {
      await qc.cancelQueries({ queryKey: queryKeys.pins });
      const prev = qc.getQueryData<number[]>(queryKeys.pins) ?? [];
      const next = new Set(prev);
      if (pin) next.add(uid);
      else next.delete(uid);
      qc.setQueryData<number[]>(queryKeys.pins, [...next]);
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(queryKeys.pins, ctx.prev);
    },
    onSuccess: (serverPins) => {
      // Reconcile with the authoritative list returned by the backend.
      qc.setQueryData(queryKeys.pins, serverPins);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.pins });
    },
  });
}
