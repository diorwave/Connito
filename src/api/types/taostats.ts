/**
 * Types for the Taostats metagraph endpoint — the on-chain source of truth for
 * SN102 neuron rankings/indicators (the Connito API's chain-weight ranking
 * differs from the real reward order).
 *
 *   GET https://api.taostats.io/api/metagraph/latest/v1?netuid=102&limit=512
 *   (called through the `/taostats` dev proxy, which injects the API key)
 *
 * Derived from the real response in src/api/samples/taostats-metagraph.json.
 * Numeric on-chain values arrive as DECIMAL STRINGS (e.g. incentive "0.108…")
 * or big-integer RAO strings (emission, daily_reward); parse before use.
 */
export interface TaostatsKey {
  ss58: string;
  hex: string;
}

export interface TaostatsNeuron {
  uid: number;
  netuid: number;
  hotkey: TaostatsKey;
  coldkey: TaostatsKey;
  active: boolean;
  validator_permit: boolean;
  is_immunity_period: boolean;
  registered_at_block: number | null;
  updated: number | null; // blocks since last update
  rank: number | null; // Taostats' own rank field — unreliable, not used for ordering
  trust: string;
  validator_trust: string;
  consensus: string;
  incentive: string; // 0..1 — the miner reward share; our ranking key
  dividends: string;
  emission: string; // RAO
  stake: string;
  daily_reward: string; // RAO
}

export interface TaostatsPagination {
  current_page: number;
  per_page: number;
  total_items: number;
  total_pages: number;
}

export interface TaostatsMetagraphResponse {
  pagination: TaostatsPagination;
  data: TaostatsNeuron[];
}
