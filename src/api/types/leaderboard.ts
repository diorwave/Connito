/**
 * Types for GET /api/v3/leaderboard, derived from the real response saved in
 * src/api/samples/leaderboard.json (Step 0). Nullability below mirrors what the
 * live API actually returns — many numeric fields ARE null for tail miners and
 * unconfigured validator slots, so every consumer must handle null.
 *
 * Shape: { data: { subnet, phase, round, leaderboard[] }, meta: {...} }
 * Notes from Step 0:
 *  - `leaderboard` is NOT reliably sorted, and `chain_weight_stake_weighted`
 *    can be null. Overall rank is derived client-side (see features/leaderboard).
 *  - There is no top-level score / val_loss per row; those live per-validator in
 *    `validator_metrics[]` and are aggregated for the table.
 */

/** Per-validator scoring of a single miner. */
export interface ValidatorMetric {
  validator_slot: number;
  validator_status: string; // "live" | "unconfigured" | ...
  validator_chain_uid: number;
  validator_hotkey: string;
  extracted_at_block: number | null;
  weight_submitted: number | null;
  val_loss: number | null;
  score_latest: number | null;
  score_latest_age_blocks: number | null;
  score_avg: number | null;
  score_samples: number | null;
  eval_status_code: number;
  eval_status_label: string;
  assignment_role_code: number;
  assignment_role: string; // "foreground" | "background"
  last_observed_commit_block: number | null;
  observed_failure_reasons: string[];
  rank: number | null;
  rank_total: number;
}

/** One miner row in the leaderboard snapshot. */
export interface LeaderboardRow {
  data_status: string;
  uid: number;
  miner_uid: string;
  hotkey: string;
  chain_weight_stake_weighted: number | null;
  hf_repo_id: string | null;
  hf_revision: string | null;
  cohort_group_code: number;
  cohort_group: string; // "A" | "B" | "tail" | ...
  last_observed_commit_block_any: number | null;
  last_observed_commit_block_lag: number | null;
  committed_recently: boolean;
  committed_this_cycle: boolean;
  evaluated_this_round: boolean;
  assigned_validator_slots: number[];
  verdict_by_validator_slots: number[];
  incentive: number;
  loss_trend: number[];
  validator_metrics: ValidatorMetric[];
}

export interface SubnetInfo {
  netuid: number;
  total_miners: number;
  validator_count: number;
}

export interface PhaseUpcoming {
  name: string;
  start_block: number;
  actor: string;
}

export interface PhaseInfo {
  name: string;
  index: number;
  started_at_block: number;
  ends_at_block: number;
  blocks_remaining: number;
  head_block: number;
  cycle_index: number;
  cycle_length: number;
  upcoming: PhaseUpcoming[];
  source: string;
}

export interface BaselineLossPoint {
  round_id: number;
  baseline_loss: number;
  timestamp: number;
}

export interface RoundStats {
  roster: number;
  scored: number;
  pending: number;
  failed: number;
  downloaded: number;
  claimed: number;
}

export interface RoundInfo {
  id: number;
  baseline_loss: number;
  stats: RoundStats;
  baseline_loss_history: BaselineLossPoint[];
}

/** Per-validator health, embedded in leaderboard `meta`. */
export interface ValidatorHealth {
  validator_slot: number;
  validator_name: string;
  validator_status: string;
  chain_active: boolean;
  prom_reachable: boolean;
  last_chain_update_block: number | null;
  last_prom_sample_age_seconds: number | null;
  scored_count: number | null;
  successful_commits_count: number | null;
  missing_count: number | null;
  failed_count: number | null;
  queued_count: number | null;
  pending_count: number | null;
}

export interface LeaderboardMeta {
  validator_count: number;
  polled_validator_count: number;
  last_success_ts: number;
  poll_interval_seconds: number;
  stale: boolean;
  stale_reason: string | null;
  served_from: string;
  contributing_validators: number[];
  chain_active_validators: number[];
  validator_health: ValidatorHealth[];
}

export interface LeaderboardData {
  subnet: SubnetInfo;
  phase: PhaseInfo;
  round: RoundInfo;
  leaderboard: LeaderboardRow[];
}

export interface LeaderboardResponse {
  data: LeaderboardData;
  meta: LeaderboardMeta;
}
