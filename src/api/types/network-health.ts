/**
 * Types for network/validator health endpoints, derived from real responses:
 *  - GET /api/v3/network-health   → src/api/samples/network-health.json
 *  - GET /api/v2/validator-status → src/api/samples/validator-status.json
 *  - GET /healthz                 → liveness probe
 */

/** Flat counters from GET /api/v3/network-health. */
export interface NetworkHealthResponse {
  liveness_heartbeats: number;
  successful_weight_sets: number;
  rpc_errors: number;
  miners_scored_current_round: number;
  miners_failed_current_round: number;
  system_cpu_percent: number;
  dht_peers: number;
}

/** One validator slot from GET /api/v2/validator-status. */
export interface ValidatorStatus {
  validator_slot: number;
  validator_chain_uid: number;
  validator_hotkey: string;
  cohort_epoch: number;
  global_version: number | null;
  cohort_epoch_in_sync: boolean;
  vtrust: number | null;
  last_weight_set_block: number | null;
  last_weight_set_age_blocks: number | null;
  last_weight_set_age_seconds: number | null;
  roster_size: number | null;
  foreground_size: number | null;
  background_size: number | null;
  scored_count: number | null;
  cohort_group_eligible_size: number | null;
  status: string; // "online" | "offline" | ...
  total_miners_in_subnet: number | null;
}

export interface ValidatorStatusResponse {
  data: ValidatorStatus[];
}

/** GET /healthz liveness probe. */
export interface HealthzResponse {
  status: string; // "ok"
  timestamp: string;
  validator_count: number;
  configured: boolean;
}
