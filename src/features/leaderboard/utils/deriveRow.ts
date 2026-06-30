/**
 * Turns a raw v3 leaderboard row into the flat shape the table renders.
 *
 * Why this layer exists: the API has NO top-level rank / score / val_loss per
 * miner — those live per-validator in `validator_metrics[]`. We aggregate them
 * here so the table stays dumb, and so the aggregation choice is documented in
 * one place:
 *  - score   = mean of non-null `score_avg` across validators
 *  - valLoss = mean of non-null `val_loss` across validators
 *  - deltaLoss = round.baseline_loss − valLoss  (improvement vs baseline;
 *                positive ⇒ better than baseline)
 *  - rank    = position after sorting all rows by chain weight desc (nulls last),
 *              i.e. the network standing, independent of the current table sort.
 *  - statusCode = representative eval-status across the miner's validators
 *                 (worst non-ok wins; else ok; else unknown).
 */

import type { LeaderboardRow, ValidatorHealth, ValidatorMetric } from '@/api/types/leaderboard';

/**
 * Count of validators that actually evaluate miners. `subnet.validator_count`
 * includes slots that are `unconfigured` (e.g. RT21) and never score, so using
 * it as a denominator means coverage can never reach "full". The meaningful
 * total is the configured validators reported in `meta.validator_health`.
 */
export function countActiveValidators(health: ValidatorHealth[]): number {
  return health.filter((v) => v.validator_status !== 'unconfigured').length;
}

/** One validator column descriptor (slot + display name + stable accent color). */
export interface Validator {
  slot: number;
  name: string;
  /** Color tied to the validator's identity, kept across any column reordering. */
  color: string;
  /** Raw health status (e.g. 'live', 'unconfigured', 'chain_inactive'). */
  status: string;
  /** Whether the validator is active on chain. */
  chainActive: boolean;
}

/**
 * Why a validator column has no value for a miner, derived from the column's
 * health — so an empty cell explains itself instead of looking like a real zero.
 * `null` ⇒ the validator is live and a missing cell is genuinely "not scored".
 */
export function validatorEmptyReason(v: Validator): { label: string; title: string } | null {
  if (/unconfigured/i.test(v.status)) {
    return { label: 'n/a', title: `${v.name} is not configured to score` };
  }
  if (!v.chainActive || /inactive/i.test(v.status)) {
    return { label: 'inactive', title: `${v.name} is inactive on chain` };
  }
  if (!/live|ok/i.test(v.status)) {
    return { label: v.status || 'no data', title: `${v.name}: ${v.status || 'no data'}` };
  }
  return null;
}

/**
 * Per-column accent colors, applied by column position so they line up with the
 * displayed validator order: 1st green, 2nd blue, 3rd purple, 4th yellow, 5th pink.
 */
export const VALIDATOR_COLORS = ['#36d399', '#4aa8ff', '#b388ff', '#ffd24a', '#ff7ac6'];

export function validatorColor(index: number): string {
  return VALIDATOR_COLORS[index % VALIDATOR_COLORS.length] ?? '#d6dde6';
}

export function validatorsFromHealth(health: ValidatorHealth[]): Validator[] {
  const list: Validator[] = health
    .map((v) => ({
      slot: v.validator_slot,
      name: v.validator_name,
      color: '',
      status: v.validator_status,
      chainActive: v.chain_active,
    }))
    .sort((a, b) => a.slot - b.slot);

  // Labelled by slot order — lowest slot = Owner v1. (The API names the lower
  // slot "Owner 2", which we override for display only.)
  let ownerSeen = 0;
  for (const v of list) {
    if (/owner/i.test(v.name)) v.name = `Owner v${++ownerSeen}`;
  }

  // Assign each validator a color by its slot order, so the color stays with the
  // validator even after columns are reordered by weight.
  list.forEach((v, i) => {
    v.color = validatorColor(i);
  });
  return list;
}


export interface DerivedRow {
  raw: LeaderboardRow;
  uid: number;
  rank: number;
  chainWeight: number | null;
  score: number | null;
  valLoss: number | null;
  deltaLoss: number | null;
  /** last − first of the in-cycle loss_trend (negative ⇒ loss dropping = good). */
  trendDelta: number | null;
  statusCode: number | null;
  committedThisCycle: boolean;
  evaluatedThisRound: boolean;
  /**
   * Whether the miner is in its registration immunity period. Sourced from
   * Taostats (`is_immunity_period`) when a key is configured; otherwise a local
   * heuristic (`data_status: never_evaluated`, excluding validators).
   */
  immunity: boolean;
  scoredByCount: number;
  assignedCount: number;
  validatorTotal: number;
  cohort: string;
  incentive: number;
  hfRepo: string | null;
  hfRevision: string | null;
  /** Per-validator metric for this miner, keyed by validator slot. */
  metricBySlot: Map<number, ValidatorMetric>;
  /** Cheap signature of all displayed values, for row memoization. */
  sig: string;
}

function meanOf(values: Array<number | null>): number | null {
  const nums = values.filter((v): v is number => v !== null && Number.isFinite(v));
  if (nums.length === 0) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** Pick the representative eval-status code across a miner's validators. */
function representativeStatus(row: LeaderboardRow): number | null {
  const codes = row.validator_metrics.map((m) => m.eval_status_code);
  if (codes.length === 0) return null;
  const error = codes.find((c) => c !== 0 && c !== 99);
  if (error !== undefined) return error;
  if (codes.some((c) => c === 0)) return 0;
  return 99;
}

function trendDelta(trend: number[]): number | null {
  if (trend.length < 2) return null;
  const first = trend[0];
  const last = trend[trend.length - 1];
  if (first === undefined || last === undefined) return null;
  return last - first;
}

/**
 * Derive all rows for a snapshot. Rank is assigned by chain-weight order across
 * the whole set, so it is stable regardless of how the user later sorts the table.
 */
export function deriveRows(
  rows: LeaderboardRow[],
  baselineLoss: number,
  validatorTotal: number,
  /** On-chain immunity from Taostats (uid→immune). When present it wins; else
   *  we fall back to the never-evaluated heuristic below. */
  immunityByUid?: Map<number, boolean>,
): DerivedRow[] {
  const weightSorted = [...rows].sort(
    (a, b) => (b.chain_weight_stake_weighted ?? 0) - (a.chain_weight_stake_weighted ?? 0),
  );
  const rankByUid = new Map<number, number>();
  weightSorted.forEach((r, i) => rankByUid.set(r.uid, i + 1));

  // The validators occupy their own UIDs and are also `never_evaluated`, so the
  // immunity proxy must exclude them to isolate genuinely new/unscored miners.
  const validatorUids = new Set<number>();
  for (const r of rows) {
    for (const m of r.validator_metrics) validatorUids.add(m.validator_chain_uid);
  }

  return rows.map((row) => {
    const valLoss = meanOf(row.validator_metrics.map((m) => m.val_loss));
    const score = meanOf(row.validator_metrics.map((m) => m.score_avg));
    const scoredByCount = row.validator_metrics.filter((m) => m.score_latest !== null).length;

    const metricBySlot = new Map<number, ValidatorMetric>();
    for (const m of row.validator_metrics) metricBySlot.set(m.validator_slot, m);

    // Signature: rank/identity + every per-validator weight·loss·status shown.
    const rank = rankByUid.get(row.uid) ?? 0;
    const perValidator = row.validator_metrics
      .map((m) => `${m.validator_slot}:${m.weight_submitted}:${m.val_loss}:${m.eval_status_code}`)
      .join('|');
    const sig = `${rank}|${row.chain_weight_stake_weighted}|${row.cohort_group}|${row.hf_repo_id}|${row.hf_revision}|${row.committed_this_cycle}|${row.data_status}|${immunityByUid?.get(row.uid)}|${perValidator}`;

    return {
      raw: row,
      uid: row.uid,
      rank,
      chainWeight: row.chain_weight_stake_weighted,
      score,
      valLoss,
      deltaLoss: valLoss === null ? null : baselineLoss - valLoss,
      trendDelta: trendDelta(row.loss_trend),
      statusCode: representativeStatus(row),
      committedThisCycle: row.committed_this_cycle,
      evaluatedThisRound: row.evaluated_this_round,
      immunity:
        immunityByUid?.get(row.uid) ??
        (row.data_status === 'never_evaluated' && !validatorUids.has(row.uid)),
      scoredByCount,
      assignedCount: row.assigned_validator_slots.length,
      validatorTotal,
      cohort: row.cohort_group,
      incentive: row.incentive,
      hfRepo: row.hf_repo_id,
      hfRevision: row.hf_revision,
      metricBySlot,
      sig,
    };
  });
}
