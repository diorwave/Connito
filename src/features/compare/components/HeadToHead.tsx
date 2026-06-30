import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { truncateMiddle } from '@/lib/format';
import { cn } from '@/lib/cn';
import { COMPARE_METRICS, winner, COLOR_A, COLOR_B, type IndicatorRanks } from '../utils';
import type { DerivedRow } from '@/features/leaderboard/utils/deriveRow';

/** "#3 / 256" rank-by-indicator chip shown under each value. */
function RankChip({ rank, total }: { rank: number | null | undefined; total: number | undefined }) {
  if (rank == null || !total) return <div className="h-3" />;
  return (
    <span className="num text-2xs text-slate-500">
      #{rank}
      <span className="text-slate-600"> / {total}</span>
    </span>
  );
}

/** Side-by-side "face-to-face" comparison of the two miners' standing metrics. */
export function HeadToHead({
  a,
  b,
  uidA,
  uidB,
  ranks,
}: {
  a: DerivedRow | null;
  b: DerivedRow | null;
  uidA: string;
  uidB: string;
  ranks: IndicatorRanks;
}) {
  const rankOf = (uid: number | null, key: string) =>
    uid != null ? (ranks.byUid.get(uid)?.[key] ?? null) : null;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-slate-800 p-5">
        <Identity row={a} uid={uidA} color={COLOR_A} align="left" />
        <span className="rounded-full border border-slate-700 px-2.5 py-1 text-2xs font-bold uppercase tracking-wide text-slate-400">
          vs
        </span>
        <Identity row={b} uid={uidB} color={COLOR_B} align="right" />
      </div>

      <div className="divide-y divide-slate-800/70">
        {COMPARE_METRICS.map((m) => {
          const av = a ? m.get(a) : null;
          const bv = b ? m.get(b) : null;
          const w = winner(av, bv, m.better);
          return (
            <div key={m.key} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-5 py-2.5">
              <div className="flex flex-col items-end">
                <div className="flex items-center gap-2">
                  {w === 'a' && <ChevronLeft size={14} style={{ color: COLOR_A }} />}
                  <span
                    className={cn('num text-lg', w === 'a' ? 'font-bold' : 'text-slate-400')}
                    style={w === 'a' ? { color: COLOR_A } : undefined}
                  >
                    {m.fmt(av)}
                  </span>
                </div>
                <RankChip rank={rankOf(a?.uid ?? null, m.key)} total={ranks.totals[m.key]} />
              </div>

              <div className="min-w-[150px] text-center" title={m.hint}>
                <div className="text-xs font-medium text-slate-300">{m.label}</div>
              </div>

              <div className="flex flex-col items-start">
                <div className="flex items-center gap-2">
                  <span
                    className={cn('num text-lg', w === 'b' ? 'font-bold' : 'text-slate-400')}
                    style={w === 'b' ? { color: COLOR_B } : undefined}
                  >
                    {m.fmt(bv)}
                  </span>
                  {w === 'b' && <ChevronRight size={14} style={{ color: COLOR_B }} />}
                </div>
                <RankChip rank={rankOf(b?.uid ?? null, m.key)} total={ranks.totals[m.key]} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Identity({
  row,
  uid,
  color,
  align,
}: {
  row: DerivedRow | null;
  uid: string;
  color: string;
  align: 'left' | 'right';
}) {
  return (
    <div className={cn('min-w-0', align === 'right' ? 'text-right' : 'text-left')}>
      <div
        className={cn(
          'flex items-center gap-2',
          align === 'right' ? 'justify-end' : 'justify-start',
        )}
      >
        <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
        <span className="text-2xs uppercase tracking-wide text-slate-500">Miner</span>
        <span className="num text-2xl font-bold" style={{ color }}>
          {uid || '—'}
        </span>
        {row && (
          <Badge tone={row.cohort === 'tail' ? 'neutral' : 'accent'}>{row.cohort}</Badge>
        )}
      </div>
      {row ? (
        <div className="num mt-1 truncate text-2xs text-slate-500" title={row.raw.hotkey}>
          {truncateMiddle(row.raw.hotkey, 6, 6)}
        </div>
      ) : (
        <div className="mt-1 text-2xs text-slate-600">not in current snapshot</div>
      )}
    </div>
  );
}
