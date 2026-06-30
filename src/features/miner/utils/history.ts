/**
 * Reshapes the per-validator history series (see api/types/miner.ts) into
 * recharts-friendly rows. The API returns, per metric, one [ts, value|null]
 * array per validator slot; charts want one row per timestamp with a column
 * per slot plus a cross-validator mean.
 */

import type { HistoryPoint, HistorySeriesByValidator } from '@/api/types/miner';

export interface ChartRow {
  t: number; // unix seconds
  mean: number | null;
  [slotKey: string]: number | null; // e.g. v1, v2, ...
}

export interface ChartSeries {
  rows: ChartRow[];
  slots: string[]; // validator slot ids present, sorted ascending
  /** True if at least one non-null value exists across all slots. */
  hasData: boolean;
}

function slotKey(slot: string): string {
  return `v${slot}`;
}

export function toChartSeries(byValidator: HistorySeriesByValidator): ChartSeries {
  const slots = Object.keys(byValidator).sort((a, b) => Number(a) - Number(b));

  // Collect every timestamp across all slots.
  const tsSet = new Set<number>();
  for (const slot of slots) {
    for (const [ts] of byValidator[slot] ?? []) tsSet.add(ts);
  }
  const timestamps = [...tsSet].sort((a, b) => a - b);

  // Index each slot's points by timestamp for O(1) lookup.
  const indexed = new Map<string, Map<number, number | null>>();
  for (const slot of slots) {
    const m = new Map<number, number | null>();
    for (const [ts, v] of byValidator[slot] ?? ([] as HistoryPoint[])) m.set(ts, v);
    indexed.set(slot, m);
  }

  let hasData = false;
  const rows: ChartRow[] = timestamps.map((t) => {
    const row: ChartRow = { t, mean: null };
    const present: number[] = [];
    for (const slot of slots) {
      const v = indexed.get(slot)?.get(t) ?? null;
      row[slotKey(slot)] = v;
      if (v !== null && Number.isFinite(v)) {
        present.push(v);
        hasData = true;
      }
    }
    row.mean = present.length ? present.reduce((a, b) => a + b, 0) / present.length : null;
    return row;
  });

  return { rows, slots, hasData };
}

export { slotKey };

/** Latest non-null mean and its delta vs the earliest non-null mean. */
export function meanSummary(series: ChartSeries): { latest: number | null; delta: number | null } {
  const means = series.rows.map((r) => r.mean).filter((v): v is number => v !== null);
  if (means.length === 0) return { latest: null, delta: null };
  const latest = means[means.length - 1] ?? null;
  const first = means[0] ?? null;
  return {
    latest,
    delta: latest !== null && first !== null ? latest - first : null,
  };
}
