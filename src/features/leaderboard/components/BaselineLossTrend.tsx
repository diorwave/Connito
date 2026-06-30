import { HelpCircle, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { fmtLoss } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { RoundInfo } from '@/api/types/leaderboard';

const WINDOW = 24; // rounds shown in the trend

/** Network baseline-loss trend over the last ~24 rounds (round.baseline_loss_history). */
export function BaselineLossTrend({ round }: { round: RoundInfo }) {
  const series = (round.baseline_loss_history ?? []).map((p) => p.baseline_loss);
  // WINDOW intervals back ⇒ WINDOW+1 points, so the left label reads "24 rounds ago".
  const values = series.slice(-(WINDOW + 1));
  const current = round.baseline_loss;

  // Trend over the window: compare current vs the window's start, with a dead-band
  // so small wobble reads as "steady".
  const first = values[0] ?? current;
  const delta = current - first;
  const rel = first !== 0 ? delta / Math.abs(first) : 0;
  const trend = Math.abs(rel) < 0.08 ? 'steady' : rel > 0 ? 'rising' : 'falling';
  const tone =
    trend === 'steady'
      ? { text: 'text-slate-400', Icon: Minus }
      : trend === 'rising'
        ? { text: 'text-amber-400', Icon: TrendingUp }
        : { text: 'text-emerald-400', Icon: TrendingDown };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 font-semibold">
          Baseline loss trend
          <HelpCircle
            size={14}
            className="text-slate-600"
            aria-label="The validators' reference loss each round; miners are scored relative to it."
          />
        </h3>
      </div>

      <div className="flex items-end justify-between">
        <p className="num text-3xl font-semibold text-white">{fmtLoss(current)}</p>
        <span className={cn('flex items-center gap-1 text-sm font-medium', tone.text)}>
          <tone.Icon size={16} />
          {trend}
        </span>
      </div>

      <div className="mt-3">
        <Sparkline values={values} />
        <div className="mt-1 flex justify-between text-2xs text-slate-500">
          <span>{values.length >= 2 ? `${values.length - 1} rounds ago` : '—'}</span>
          <span>now</span>
        </div>
      </div>
    </div>
  );
}

/** Minimal line sparkline (SVG) — accent stroke with a soft area fill. */
function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) {
    return <div className="h-12 rounded-lg bg-slate-800/40" />;
  }
  const w = 300;
  const h = 48;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xy = values.map((v, i) => {
    const x = (i / (values.length - 1)) * w;
    const y = h - ((v - min) / span) * (h - 4) - 2;
    return [x, y] as const;
  });
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `0,${h} ${line} ${w},${h}`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-12 w-full" preserveAspectRatio="none">
      <polygon points={area} fill="rgba(96,165,250,0.12)" />
      <polyline points={line} fill="none" stroke="#60a5fa" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
