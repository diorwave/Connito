/** Types for the per-cycle archive (our backend: GET /cycles, /cycles/miner/{uid}). */

export interface ValidatorScore {
  val_loss: number | null;
  score_avg: number | null;
  score_latest: number | null;
  weight_submitted: number | null;
  eval_status_code: number | null;
}

export interface CyclePoint {
  cycle: number;
  rank: number | null;
  chain_weight: number | null;
  incentive: number | null;
  val_loss_mean: number | null;
  score_mean: number | null;
  baseline_loss: number | null;
  cohort: string | null;
  per_validator: Record<string, ValidatorScore>;
}

export interface MinerCycleSeries {
  miner_uid: number;
  points: CyclePoint[]; // ascending by cycle
}

export interface CyclesIndex {
  cycles: number[];
  count: number;
  latest: number | null;
  earliest: number | null;
}
