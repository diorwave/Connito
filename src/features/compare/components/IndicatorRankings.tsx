import { COMPARE_METRICS, computeIndicatorRanks } from '../utils';
import type { DerivedRow } from '@/features/leaderboard/utils/deriveRow';

/** This miner's standing across the field, ranked separately by each indicator. */
export function IndicatorRankings({ row, rows }: { row: DerivedRow; rows: DerivedRow[] }) {
  const ranks = computeIndicatorRanks(rows, COMPARE_METRICS);
  const rec = ranks.byUid.get(row.uid) ?? {};
  const metrics = COMPARE_METRICS.filter((m) => m.key !== 'rank' && m.better !== 'none');

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {metrics.map((m) => {
        const r = rec[m.key];
        const total = ranks.totals[m.key];
        return (
          <div key={m.key} className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
            <p className="text-2xs uppercase tracking-wide text-slate-500">{m.label}</p>
            <p className="num mt-1 text-2xl font-bold text-white">{r != null ? `#${r}` : '—'}</p>
            <p className="num text-2xs text-slate-500">
              {r != null && total ? `of ${total} · ` : ''}
              {m.fmt(m.get(row))}
            </p>
          </div>
        );
      })}
    </div>
  );
}
