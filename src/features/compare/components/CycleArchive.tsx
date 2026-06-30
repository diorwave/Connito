import { Fragment, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Pagination } from '@/components/ui/Pagination';
import { usePagination } from '@/hooks/usePagination';
import { useMinerCycleSeries } from '@/features/cycles/api';

const PAGE_SIZE = 12;
import { fmtWeight, fmtLoss, fmtNum } from '@/lib/format';
import { cn } from '@/lib/cn';
import { COLOR_A, COLOR_B, winner } from '../utils';
import type { CyclePoint, MinerCycleSeries, ValidatorScore } from '@/api/types/cycles';
import type { Validator } from '@/features/leaderboard/utils/deriveRow';

interface RowMove extends CyclePoint {
  move: number | null; // prevRank - rank (positive = moved UP / improved)
}

/** Index a series by cycle and annotate each point with its rank movement vs the prior cycle. */
function withMovement(series: MinerCycleSeries | undefined): Map<number, RowMove> {
  const map = new Map<number, RowMove>();
  const pts = series?.points ?? [];
  pts.forEach((p, i) => {
    const prev = pts[i - 1];
    const move = prev?.rank != null && p.rank != null ? prev.rank - p.rank : null;
    map.set(p.cycle, { ...p, move });
  });
  return map;
}

export function CycleArchive({
  uidA,
  uidB,
  validators,
}: {
  uidA: string;
  uidB: string;
  validators: Validator[];
}) {
  const a = useMinerCycleSeries(uidA);
  const b = useMinerCycleSeries(uidB);
  const [openCycle, setOpenCycle] = useState<number | null>(null);

  const moveA = useMemo(() => withMovement(a.data), [a.data]);
  const moveB = useMemo(() => withMovement(b.data), [b.data]);

  const cycles = useMemo(() => {
    const s = new Set<number>([...moveA.keys(), ...moveB.keys()]);
    return [...s].sort((x, y) => x - y);
  }, [moveA, moveB]);

  // Table paginates over cycles newest-first; the chart above always shows all.
  const tableCycles = useMemo(() => [...cycles].reverse(), [cycles]);
  const pager = usePagination(tableCycles, PAGE_SIZE);

  if (a.isLoading || b.isLoading) return <Skeleton className="h-72" />;

  if (cycles.length === 0) {
    return (
      <EmptyState
        title="No archived cycles yet for these miners"
        hint="The backend archives a snapshot each time a cycle completes (~every 1.75h). Movement and trends appear here as cycles accumulate."
      />
    );
  }

  const latest = cycles[cycles.length - 1]!;
  const chartRows = cycles.map((c) => ({
    cycle: c,
    a: moveA.get(c)?.rank ?? null,
    b: moveB.get(c)?.rank ?? null,
  }));

  return (
    <div className="space-y-4">
      {/* Latest standing + movement vs previous cycle */}
      <div className="grid gap-3 sm:grid-cols-2">
        <MovementCard label={`Miner ${uidA}`} color={COLOR_A} row={moveA.get(latest)} />
        <MovementCard label={`Miner ${uidB}`} color={COLOR_B} row={moveB.get(latest)} />
      </div>

      {/* Rank over cycles (lower = better, so Y is reversed) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="mb-2 text-2xs uppercase tracking-wide text-slate-400">
          Rank over cycles (archived){cycles.length < 2 && ' — needs ≥2 cycles to draw a trend'}
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartRows} margin={{ top: 6, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="2 4" vertical={false} />
              <XAxis
                dataKey="cycle"
                stroke="var(--fg-faint)"
                tick={{ fontSize: 10 }}
                minTickGap={24}
              />
              <YAxis
                stroke="var(--fg-faint)"
                tick={{ fontSize: 10 }}
                width={36}
                reversed
                domain={['auto', 'auto']}
                allowDecimals={false}
              />
              <Tooltip
                content={(p) => (
                  <RankTooltip active={p.active} label={p.label} payload={p.payload as Payload} />
                )}
              />
              <Line type="monotone" dataKey="a" stroke={COLOR_A} strokeWidth={2} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
              <Line type="monotone" dataKey="b" stroke={COLOR_B} strokeWidth={2} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Per-cycle table, newest first. Click a row to reveal the 5 validators' scores. */}
      <Table>
        <THead>
          <tr>
            <Th>Cycle</Th>
            <Th align="right"><Dot c={COLOR_A} /> A rank</Th>
            <Th align="right"><Dot c={COLOR_B} /> B rank</Th>
            <Th align="right">A weight</Th>
            <Th align="right">B weight</Th>
          </tr>
        </THead>
        <TBody>
          {pager.pageItems.map((c) => {
            const ra = moveA.get(c);
            const rb = moveB.get(c);
            const open = openCycle === c;
            return (
              <Fragment key={c}>
                <tr
                  onClick={() => setOpenCycle(open ? null : c)}
                  className="cursor-pointer border-b border-border/50 transition-colors hover:bg-bg-hover"
                >
                  <Td className="num whitespace-nowrap text-slate-400">
                    <span className={cn('mr-1.5 inline-block text-[8px] text-fg-faint transition-transform', open && 'rotate-90')}>▶</span>
                    {c}
                  </Td>
                  <RankCell row={ra} color={COLOR_A} />
                  <RankCell row={rb} color={COLOR_B} />
                  <Td align="right" className="num text-slate-400">{ra ? fmtWeight(ra.chain_weight) : '—'}</Td>
                  <Td align="right" className="num text-slate-400">{rb ? fmtWeight(rb.chain_weight) : '—'}</Td>
                </tr>
                {open && (
                  <tr className="border-b border-border/50 bg-bg-inset/40">
                    <td colSpan={5} className="px-4 py-3">
                      <ValidatorScores a={ra} b={rb} validators={validators} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </TBody>
      </Table>
      <Pagination
        page={pager.page}
        totalPages={pager.totalPages}
        total={pager.total}
        start={pager.start}
        end={pager.end}
        onPage={pager.setPage}
        noun="cycles"
        className="px-0"
      />
      <p className="text-2xs text-slate-500">Click a cycle to see the 5 validators&apos; scores for that cycle.</p>
    </div>
  );
}

/** The five validators' archived scores for one cycle, A vs B with winner highlight. */
function ValidatorScores({
  a,
  b,
  validators,
}: {
  a: CyclePoint | undefined;
  b: CyclePoint | undefined;
  validators: Validator[];
}) {
  // Union of slots present in either miner's snapshot, plus any known validators.
  const slots = useMemo(() => {
    const s = new Set<string>();
    validators.forEach((v) => s.add(String(v.slot)));
    Object.keys(a?.per_validator ?? {}).forEach((k) => s.add(k));
    Object.keys(b?.per_validator ?? {}).forEach((k) => s.add(k));
    return [...s].sort((x, y) => Number(x) - Number(y));
  }, [a, b, validators]);

  const nameFor = (slot: string) =>
    validators.find((v) => String(v.slot) === slot)?.name ?? `slot ${slot}`;
  const colorFor = (slot: string) =>
    validators.find((v) => String(v.slot) === slot)?.color ?? '#64748b';

  const FIELDS: { key: keyof ValidatorScore; label: string; better: 'higher' | 'lower'; fmt: (v: number | null) => string }[] = [
    { key: 'score_avg', label: 'Score', better: 'higher', fmt: (v) => (v == null ? '—' : fmtNum(v, 3)) },
    { key: 'val_loss', label: 'Val loss', better: 'lower', fmt: (v) => (v == null ? '—' : fmtLoss(v)) },
    { key: 'weight_submitted', label: 'Weight', better: 'higher', fmt: (v) => (v == null ? '—' : fmtWeight(v)) },
  ];

  return (
    <table className="w-full text-2xs">
      <thead>
        <tr className="text-fg-faint">
          <th className="py-1 text-left font-medium uppercase tracking-wide">Validator</th>
          {FIELDS.map((f) => (
            <th key={f.key} className="py-1 text-right font-medium uppercase tracking-wide">
              {f.label} <span className="text-slate-600">(A·B)</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {slots.map((slot) => {
          const sa = a?.per_validator?.[slot] as ValidatorScore | undefined;
          const sb = b?.per_validator?.[slot] as ValidatorScore | undefined;
          return (
            <tr key={slot}>
              <td className="py-1">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: colorFor(slot) }} />
                  {nameFor(slot)}
                </span>
              </td>
              {FIELDS.map((f) => {
                const av = (sa?.[f.key] ?? null) as number | null;
                const bv = (sb?.[f.key] ?? null) as number | null;
                const w = winner(av, bv, f.better);
                return (
                  <td key={f.key} className="py-1 text-right">
                    <span className={cn('num', w === 'a' ? 'font-bold' : 'text-slate-400')} style={w === 'a' ? { color: COLOR_A } : undefined}>
                      {f.fmt(av)}
                    </span>
                    <span className="px-1 text-slate-600">·</span>
                    <span className={cn('num', w === 'b' ? 'font-bold' : 'text-slate-400')} style={w === 'b' ? { color: COLOR_B } : undefined}>
                      {f.fmt(bv)}
                    </span>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Dot({ c }: { c: string }) {
  return <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: c }} />;
}

function Move({ move }: { move: number | null | undefined }) {
  if (move == null) return <Minus size={12} className="text-slate-600" />;
  if (move > 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-emerald-400">
        <TrendingUp size={12} />+{move}
      </span>
    );
  if (move < 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-red-400">
        <TrendingDown size={12} />{move}
      </span>
    );
  return <Minus size={12} className="text-slate-600" />;
}

function RankCell({ row, color }: { row: RowMove | undefined; color: string }) {
  if (!row || row.rank == null) return <Td align="right" className="text-slate-600">—</Td>;
  return (
    <Td align="right" className="whitespace-nowrap">
      <span className="num font-semibold" style={{ color }}>#{row.rank}</span>
      <span className="ml-2 text-2xs"><Move move={row.move} /></span>
    </Td>
  );
}

function MovementCard({
  label,
  color,
  row,
}: {
  label: string;
  color: string;
  row: RowMove | undefined;
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between">
        <span className="num text-sm font-semibold" style={{ color }}>{label}</span>
        <span className="text-2xs text-slate-500">latest archived cycle</span>
      </div>
      {!row || row.rank == null ? (
        <p className="mt-2 text-sm text-slate-500">Not present in the latest archived cycle.</p>
      ) : (
        <div className="mt-2 flex items-end gap-3">
          <span className="num text-3xl font-bold text-white">#{row.rank}</span>
          <span className="num pb-1 text-sm">
            <Move move={row.move} />
            <span className="ml-1 text-slate-600">vs prev cycle</span>
          </span>
        </div>
      )}
    </div>
  );
}

type Payload = Array<{ dataKey?: string | number; value?: number | null }> | undefined;

function RankTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload: Payload;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const v = (k: string) => payload.find((p) => p.dataKey === k)?.value;
  return (
    <div className="rounded border border-border-strong bg-bg-inset px-2 py-1.5 text-2xs shadow-lg">
      <div className="num mb-1 text-fg-faint">cycle {label}</div>
      <div className="flex items-center justify-between gap-3" style={{ color: COLOR_A }}>
        <span>A</span>
        <span className="num">{v('a') == null ? '—' : `#${v('a')}`}</span>
      </div>
      <div className="flex items-center justify-between gap-3" style={{ color: COLOR_B }}>
        <span>B</span>
        <span className="num">{v('b') == null ? '—' : `#${v('b')}`}</span>
      </div>
    </div>
  );
}
