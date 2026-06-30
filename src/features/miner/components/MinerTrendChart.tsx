import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { fmtClock } from '@/lib/time';
import { slotKey, type ChartSeries } from '../utils/history';

/** Faint per-validator palette; the cross-validator mean is drawn in accent. */
const SLOT_COLORS = ['#7a8aa0', '#5a9bd4', '#9b7fd4', '#d49b5a', '#5ad4a8'];
const MEAN_COLOR = '#3fb6ff';

interface Props {
  title: string;
  series: ChartSeries;
  nameBySlot: Map<string, string>;
  digits?: number;
  reverseY?: boolean; // for rank, where lower is better
}

export function MinerTrendChart({
  title,
  series,
  nameBySlot,
  digits = 3,
  reverseY = false,
}: Props) {
  if (!series.hasData) {
    return (
      <EmptyState
        title={`No ${title.toLowerCase()} history`}
        hint="The validators have not reported this metric for this miner yet."
      />
    );
  }

  const fmt = (v: number) => v.toFixed(digits);

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series.rows} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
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
            width={44}
            domain={['auto', 'auto']}
            reversed={reverseY}
            tickFormatter={(v: number) => fmt(v)}
            allowDecimals
          />
          <Tooltip
            content={(p) => (
              <ChartTooltip
                active={p.active}
                label={p.label}
                payload={p.payload as TooltipLikeProps['payload']}
                nameBySlot={nameBySlot}
                digits={digits}
              />
            )}
          />
          {series.slots.map((slot, i) => (
            <Line
              key={slot}
              type="monotone"
              dataKey={slotKey(slot)}
              name={nameBySlot.get(slot) ?? `slot ${slot}`}
              stroke={SLOT_COLORS[i % SLOT_COLORS.length]}
              strokeWidth={1}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
              opacity={0.7}
            />
          ))}
          <Line
            type="monotone"
            dataKey="mean"
            name="mean"
            stroke={MEAN_COLOR}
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

/** Minimal shape of the props recharts passes to a custom Tooltip `content`. */
interface TooltipLikeProps {
  active?: boolean;
  label?: string | number;
  payload?: Array<{ dataKey?: string | number; value?: number | null; color?: string }>;
  nameBySlot: Map<string, string>;
  digits: number;
}

function ChartTooltip({ active, payload, label, nameBySlot, digits }: TooltipLikeProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded border border-border-strong bg-bg-inset px-2 py-1.5 text-2xs shadow-lg">
      <div className="num mb-1 text-fg-faint">{fmtClock(Number(label))}</div>
      {payload
        .filter((p) => p.value !== null && p.value !== undefined)
        .map((p) => {
          const key = String(p.dataKey);
          const name = key === 'mean' ? 'mean' : (nameBySlot.get(key.replace(/^v/, '')) ?? key);
          return (
            <div key={key} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5" style={{ color: p.color }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
                {name}
              </span>
              <span className="num text-fg">{Number(p.value).toFixed(digits)}</span>
            </div>
          );
        })}
    </div>
  );
}
