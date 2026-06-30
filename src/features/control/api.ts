import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  apiGet,
  backendGet,
  backendPost,
  backendPut,
  backendDelete,
  ApiError,
} from '@/api/client';
import { endpoints, backendEndpoints } from '@/api/endpoints';
import { queryKeys } from '@/config/constants';
import { env } from '@/config/env';
import type { HealthzResponse } from '@/api/types/network-health';
import type {
  AuditEntry,
  ConnectionInfo,
  ConnectionRequest,
  ControlActionName,
  ControlLogs,
  ControlResult,
  StatusReport,
} from '@/api/types/control';

export type Reachability = 'checking' | 'reachable' | 'unreachable';

export interface ConnectionStatus {
  state: Reachability;
  validatorCount: number | null;
  configured: boolean | null;
  checkedAt: number | null; // ms epoch of last settled check
  error: string | null;
}

/**
 * Connection / liveness indicator backed by GET /healthz.
 * This is the seed of the future control plane — for v1 it only reports whether
 * the API is reachable. The hook always resolves to a ConnectionStatus (it maps
 * fetch failures to `unreachable`) so the UI never has to special-case errors.
 */
export function useConnectionStatus() {
  const query = useQuery({
    queryKey: queryKeys.health,
    queryFn: async ({ signal }): Promise<ConnectionStatus> => {
      try {
        const res = await apiGet<HealthzResponse>(endpoints.healthz, { signal, timeoutMs: 8000 });
        return {
          state: res.status === 'ok' ? 'reachable' : 'unreachable',
          validatorCount: res.validator_count,
          configured: res.configured,
          checkedAt: Date.now(),
          error: null,
        };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        return {
          state: 'unreachable',
          validatorCount: null,
          configured: null,
          checkedAt: Date.now(),
          error: err instanceof ApiError ? err.message : 'Unreachable',
        };
      }
    },
    refetchInterval: env.healthRefreshMs,
    retry: false,
  });

  const status: ConnectionStatus = query.data ?? {
    state: 'checking',
    validatorCount: null,
    configured: null,
    checkedAt: null,
    error: null,
  };

  return { status, isFetching: query.isFetching, refetch: query.refetch };
}

// ---------------------------------------------------------------------------
// v2 control backend (authenticated). These hit the FastAPI backend, not Connito.
// ---------------------------------------------------------------------------

/** Whether/where the operator's VPS connection is configured (GET /control/connection). */
export function useConnection(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.controlConnection,
    queryFn: ({ signal }) =>
      backendGet<ConnectionInfo>(backendEndpoints.controlConnection, { signal }),
    enabled,
    retry: false,
  });
}

/** Set the VPS connection (PUT /control/connection); enables status + actions. */
export function useSetConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (req: ConnectionRequest) =>
      backendPut<ConnectionInfo>(backendEndpoints.controlConnection, req),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.controlConnection });
      qc.invalidateQueries({ queryKey: queryKeys.controlStatus });
    },
  });
}

/** Clear the VPS connection (DELETE /control/connection). */
export function useClearConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => backendDelete<ConnectionInfo>(backendEndpoints.controlConnection),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.controlConnection });
      qc.removeQueries({ queryKey: queryKeys.controlStatus });
    },
  });
}

/** Live miner/trainer status from the backend (GET /control/status). */
export function useControlStatus(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.controlStatus,
    queryFn: ({ signal }) => backendGet<StatusReport>(backendEndpoints.controlStatus, { signal }),
    enabled,
    refetchInterval: env.healthRefreshMs,
    retry: false,
  });
}

/** Recent audit entries (GET /audit). */
export function useAudit(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.audit,
    queryFn: ({ signal }) => backendGet<AuditEntry[]>(backendEndpoints.audit, { signal }),
    enabled,
    refetchInterval: 15_000,
    retry: false,
  });
}

/** Live SSH/control log lines for the in-app terminal (GET /control/logs). Polls fast. */
export function useControlLogs(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.controlLogs,
    queryFn: ({ signal }) => backendGet<ControlLogs>(backendEndpoints.controlLogs, { signal }),
    enabled,
    refetchInterval: 2000,
    retry: false,
  });
}

/** Execute a control action (POST /control/{action}); refreshes status + audit. */
export function useControlAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: ControlActionName) =>
      backendPost<ControlResult>(backendEndpoints.controlAction(action)),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.controlStatus });
      qc.invalidateQueries({ queryKey: queryKeys.audit });
    },
  });
}
