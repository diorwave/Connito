/** Comparison metric definitions, winner logic, and history-series merging. */

import type { DerivedRow } from '@/features/leaderboard/utils/deriveRow';
import type { ChartSeries } from '@/features/miner/utils/history';
import { fmtWeight, fmtLoss, fmtNum } from '@/lib/format';

export type Better = 'higher' | 'lower' | 'none';
export type Side = 'a' | 'b' | 'tie' | 'none';

/** Stable identity colors for the two compared miners. */
export const COLOR_A = '#38bdf8'; // sky-400
export const COLOR_B = '#f59e0b'; // amber-500

export interface MetricDef {
  key: string;
  label: string;
  better: Better;
  get: (r: DerivedRow) => number | null;
  fmt: (v: number | null) => string;
  hint: string;
}

/** The metrics that decide standing, ordered from outcome (rank) → inputs (loss). */
export const COMPARE_METRICS: MetricDef[] = [
  {
    key: 'rank',
    label: 'Network rank',
    better: 'lower',
    get: (r) => (r.rank > 0 ? r.rank : null),
    fmt: (v) => (v == null ? '—' : `#${v}`),
    hint: 'Final standing — miners ordered by chain weight. Lower is better.',
  },
  {
    key: 'chainWeight',
    label: 'Chain weight',
    better: 'higher',
    get: (r) => r.chainWeight,
    fmt: (v) => (v == null ? '—' : fmtWeight(v)),
    hint: 'Stake-weighted on-chain weight — what rank is sorted by and what drives rewards.',
  },
  {
    key: 'incentive',
    label: 'Incentive',
    better: 'higher',
    get: (r) => r.incentive,
    fmt: (v) => (v == null ? '—' : fmtNum(v, 3)),
    hint: 'On-chain incentive emitted to the miner this cycle.',
  },
  {
    key: 'score',
    label: 'Score (avg)',
    better: 'higher',
    get: (r) => r.score,
    fmt: (v) => (v == null ? '—' : fmtNum(v, 3)),
    hint: 'Mean validator score — derived from how far val_loss beats the baseline.',
  },
  {
    key: 'valLoss',
    label: 'Val loss',
    better: 'lower',
    get: (r) => r.valLoss,
    fmt: (v) => (v == null ? '—' : fmtLoss(v)),
    hint: 'Mean validation loss across validators. Lower is better — it feeds score.',
  },
  {
    key: 'deltaLoss',
    label: 'Δ vs baseline',
    better: 'higher',
    get: (r) => r.deltaLoss,
    fmt: (v) => (v == null ? '—' : (v >= 0 ? '+' : '') + fmtNum(v, 4)),
    hint: 'baseline_loss − val_loss. Positive means beating the round baseline.',
  },
  {
    key: 'acceptance',
    label: 'Validator acceptance',
    better: 'higher',
    get: (r) => (r.validatorTotal > 0 ? (r.scoredByCount / r.validatorTotal) * 100 : null),
    fmt: (v) => (v == null ? '—' : `${Math.round(v)}%`),
    hint: 'Share of validators that scored this miner this cycle.',
  },
];

export interface IndicatorRanks {
  /** uid → metricKey → 1-based rank across the field (null if no value). */
  byUid: Map<number, Record<string, number | null>>;
  /** metricKey → number of miners that had a value (the "of N"). */
  totals: Record<string, number>;
}

/**
 * For each metric, rank ALL miners across the field by that indicator (respecting
 * its better-direction). Lets us show "where does this miner stand per indicator".
 */
export function computeIndicatorRanks(rows: DerivedRow[], metrics: MetricDef[]): IndicatorRanks {
  const byUid = new Map<number, Record<string, number | null>>();
  const totals: Record<string, number> = {};
  for (const r of rows) byUid.set(r.uid, {});

  for (const m of metrics) {
    if (m.better === 'none' || m.key === 'rank') continue; // rank IS the standing
    const withVal = rows
      .map((r) => ({ uid: r.uid, v: m.get(r) }))
      .filter((x): x is { uid: number; v: number } => x.v != null && Number.isFinite(x.v));
    withVal.sort((a, b) => (m.better === 'higher' ? b.v - a.v : a.v - b.v));
    totals[m.key] = withVal.length;
    const ranked = new Set<number>();
    withVal.forEach((x, i) => {
      const rec = byUid.get(x.uid);
      if (rec) rec[m.key] = i + 1;
      ranked.add(x.uid);
    });
    for (const r of rows) {
      if (!ranked.has(r.uid)) {
        const rec = byUid.get(r.uid);
        if (rec) rec[m.key] = null;
      }
    }
  }
  return { byUid, totals };
}

/** Which side wins a metric given its "better" direction. */
export function winner(a: number | null, b: number | null, better: Better): Side {
  if (better === 'none' || a == null || b == null) return 'none';
  if (a === b) return 'tie';
  const aWins = better === 'higher' ? a > b : a < b;
  return aWins ? 'a' : 'b';
}

export interface MergedRow {
  t: number;
  a: number | null;
  b: number | null;
}

/** Merge two per-validator-mean series into aligned {t, a, b} rows by timestamp. */
export function mergeMeans(a: ChartSeries, b: ChartSeries): MergedRow[] {
  const map = new Map<number, { a: number | null; b: number | null }>();
  for (const r of a.rows) map.set(r.t, { a: r.mean, b: null });
  for (const r of b.rows) {
    const e = map.get(r.t) ?? { a: null, b: null };
    e.b = r.mean;
    map.set(r.t, e);
  }
  return [...map.entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([t, v]) => ({ t, a: v.a, b: v.b }));
}
