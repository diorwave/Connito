/**
 * Types for GET /api/v2/miner/{uid}/history, derived from the real response in
 * src/api/samples/miner-history.json (Step 0).
 *
 * Depth observed (Step 0): 15 points per series spanning ~24h, one point per
 * cycle (step_seconds == cycle_length_seconds ≈ 6288s). Series exist PER VALIDATOR
 * SLOT, and individual point values can be null. Available metrics: val_loss,
 * score_latest, score_avg, rank, rank_total. This determines which trends the
 * "My Miner" page can render — we show exactly these, nothing fabricated.
 *
 * Shape: { data: { miner_uid, hotkey, range, series }, meta }
 *  - series[metric][validatorSlot] = Array<[unixSeconds, value | null]>
 */

/** A single [timestamp(unix seconds), value] sample. value may be null (gap). */
export type HistoryPoint = [number, number | null];

/** Metrics returned by the history endpoint, keyed by validator slot (string). */
export type HistorySeriesByValidator = Record<string, HistoryPoint[]>;

export interface HistoryMetrics {
  val_loss: HistorySeriesByValidator;
  score_latest: HistorySeriesByValidator;
  score_avg: HistorySeriesByValidator;
  rank: HistorySeriesByValidator;
  rank_total: HistorySeriesByValidator;
}

/** The metric keys we can chart. */
export type HistoryMetricKey = keyof HistoryMetrics;

export interface HistoryRange {
  start_iso: string;
  end_iso: string;
  start_unix: number;
  end_unix: number;
  step_seconds: number;
}

export interface MinerHistoryData {
  miner_uid: number;
  hotkey: string;
  range: HistoryRange;
  series: HistoryMetrics;
}

export interface MinerHistoryMeta {
  stale: boolean;
  stale_reason: string | null;
  served_from: string;
  points_per_series: number;
  series_requested: number[];
  unknown_validators: number[];
  partial_history: boolean;
  history_oldest_cycle: number | null;
  metagraph_available: boolean;
  cycle_length_blocks: number | null;
  cycle_length_seconds: number | null;
  cycle_length_source: string | null;
  field_provenance: {
    series: Record<string, string>;
  };
}

export interface MinerHistoryResponse {
  data: MinerHistoryData;
  meta: MinerHistoryMeta;
}
