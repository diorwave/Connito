import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtClock } from '@/lib/time';
import { toChartSeries } from '@/features/miner/utils/history';
import { mergeMeans, COLOR_A, COLOR_B, type MergedRow } from '../utils';
import type { HistoryMetrics } from '@/api/types/miner';

const PANELS = [
  { key: 'val_loss' as const, title: 'Val loss', digits: 4, reverseY: false, baseline: true },
  { key: 'score_avg' as const, title: 'Score (avg)', digits: 3, reverseY: false, baseline: false },
  { key: 'rank' as const, title: 'Rank', digits: 0, reverseY: true, baseline: false },
];

/** Per-cycle overlay of miner A vs miner B (cross-validator means) for each metric. */
export function CompareTrends({
  histA,
  histB,
  uidA,
  uidB,
  baseline,
}: {
  histA: HistoryMetrics | undefined;
  histB: HistoryMetrics | undefined;
  uidA: string;
  uidB: string;
  baseline: number | null;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {PANELS.map((p) => {
        const a = histA ? toChartSeries(histA[p.key]) : null;
        const b = histB ? toChartSeries(histB[p.key]) : null;
        const rows = a && b ? mergeMeans(a, b) : [];
        const hasData = rows.some((r) => r.a != null || r.b != null);
        return (
          <div key={p.key} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-2xs uppercase tracking-wide text-slate-400">{p.title}</span>
              <Legend uidA={uidA} uidB={uidB} />
            </div>
            {hasData ? (
              <Chart
                rows={rows}
                digits={p.digits}
                reverseY={p.reverseY}
                baseline={p.baseline ? baseline : null}
              />
            ) : (
              <div className="flex h-48 items-center justify-center">
                <EmptyState title="No overlapping history" hint="One or both miners lack this series." />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Legend({ uidA, uidB }: { uidA: string; uidB: string }) {
  return (
    <div className="flex items-center gap-3 text-2xs">
      <span className="flex items-center gap-1" style={{ color: COLOR_A }}>
        <span className="h-1.5 w-3 rounded-full" style={{ background: COLOR_A }} /> {uidA}
      </span>
      <span className="flex items-center gap-1" style={{ color: COLOR_B }}>
        <span className="h-1.5 w-3 rounded-full" style={{ background: COLOR_B }} /> {uidB}
      </span>
    </div>
  );
}

function Chart({
  rows,
  digits,
  reverseY,
  baseline,
}: {
  rows: MergedRow[];
  digits: number;
  reverseY: boolean;
  baseline: number | null;
}) {
  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 6, right: 10, bottom: 2, left: 2 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="t"
            tickFormatter={(t: number) => fmtClock(t)}
            stroke="var(--fg-faint)"
            tick={{ fontSize: 10 }}
            minTickGap={28}
          />
          <YAxis
            stroke="var(--fg-faint)"
            tick={{ fontSize: 10 }}
            width={42}
            domain={['auto', 'auto']}
            reversed={reverseY}
            tickFormatter={(v: number) => v.toFixed(digits)}
            allowDecimals
          />
          <Tooltip
            content={(p) => (
              <TrendTooltip
                active={p.active}
                label={p.label}
                payload={p.payload as TooltipPayload}
                digits={digits}
              />
            )}
          />
          {baseline != null && (
            <ReferenceLine
              y={baseline}
              stroke="#64748b"
              strokeDasharray="4 4"
              label={{ value: 'baseline', position: 'insideTopRight', fontSize: 9, fill: '#64748b' }}
            />
          )}
          <Line
            type="monotone"
            dataKey="a"
            name="a"
            stroke={COLOR_A}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="b"
            name="b"
            stroke={COLOR_B}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

type TooltipPayload = Array<{ dataKey?: string | number; value?: number | null }> | undefined;

function TrendTooltip({
  active,
  payload,
  label,
  digits,
}: {
  active?: boolean;
  payload: TooltipPayload;
  label?: string | number;
  digits: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const val = (k: string) => payload.find((p) => p.dataKey === k)?.value;
  const a = val('a');
  const b = val('b');
  return (
    <div className="rounded border border-border-strong bg-bg-inset px-2 py-1.5 text-2xs shadow-lg">
      <div className="num mb-1 text-fg-faint">{fmtClock(Number(label))}</div>
      <Row color={COLOR_A} label="A" value={a} digits={digits} />
      <Row color={COLOR_B} label="B" value={b} digits={digits} />
    </div>
  );
}

function Row({
  color,
  label,
  value,
  digits,
}: {
  color: string;
  label: string;
  value: number | null | undefined;
  digits: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5" style={{ color }}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
        {label}
      </span>
      <span className="num text-fg">{value == null ? '—' : Number(value).toFixed(digits)}</span>
    </div>
  );
}
