import { Fragment, useMemo, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Pagination } from '@/components/ui/Pagination';
import { usePagination } from '@/hooks/usePagination';
import { useMinerCycleSeries } from '../api';

const PAGE_SIZE = 12;
import { fmtWeight, fmtLoss, fmtNum } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { CyclePoint, ValidatorScore } from '@/api/types/cycles';
import type { Validator } from '@/features/leaderboard/utils/deriveRow';

interface CycleDelta {
  rank: number | null;
  chain_weight: number | null;
  val_loss_mean: number | null;
  score_mean: number | null;
}

/** Per-cycle change vs the PREVIOUS cycle (raw current − previous), keyed by cycle. */
function deltas(points: CyclePoint[]): Map<number, CycleDelta> {
  const m = new Map<number, CycleDelta>();
  const sub = (cur: number | null, prev: number | null | undefined) =>
    cur != null && prev != null ? cur - prev : null;
  points.forEach((p, i) => {
    const prev = points[i - 1];
    m.set(p.cycle, {
      rank: sub(p.rank, prev?.rank),
      chain_weight: sub(p.chain_weight, prev?.chain_weight),
      val_loss_mean: sub(p.val_loss_mean, prev?.val_loss_mean),
      score_mean: sub(p.score_mean, prev?.score_mean),
    });
  });
  return m;
}

/** A small ▲/▼ delta, green when it's an improvement for the metric's direction. */
function MetricDelta({
  delta,
  better,
  digits,
}: {
  delta: number | null | undefined;
  better: 'higher' | 'lower';
  digits: number;
}) {
  if (delta == null || delta === 0) return <div className="text-2xs text-slate-600">–</div>;
  const improved = better === 'higher' ? delta > 0 : delta < 0;
  const Arrow = delta > 0 ? TrendingUp : TrendingDown;
  return (
    <div className={cn('num flex items-center justify-end gap-0.5 text-2xs', improved ? 'text-emerald-400' : 'text-red-400')}>
      <Arrow size={10} />
      {Math.abs(delta).toFixed(digits)}
    </div>
  );
}

/** A numeric cell with its per-cycle delta beneath. */
function DeltaCell({
  text,
  delta,
  better,
  digits,
  valueClass,
}: {
  text: string;
  delta: number | null | undefined;
  better: 'higher' | 'lower';
  digits: number;
  valueClass?: string;
}) {
  return (
    <Td align="right" className="whitespace-nowrap">
      <div className={cn('num', valueClass ?? 'text-slate-200')}>{text}</div>
      <MetricDelta delta={delta} better={better} digits={digits} />
    </Td>
  );
}

/**
 * Archived per-cycle metrics for one miner. Each row shows the scalar + cross-validator
 * AVERAGED values (val_loss / score are the mean over the validators that scored the
 * miner); expand a row to see the individual per-validator values that produced them.
 */
export function MinerCycleMetrics({ uid, validators }: { uid: string; validators: Validator[] }) {
  const series = useMinerCycleSeries(uid);
  const [open, setOpen] = useState<number | null>(null);

  const deltaByCycle = useMemo(() => deltas(series.data?.points ?? []), [series.data]);
  const points = useMemo(
    () => [...(series.data?.points ?? [])].reverse(), // newest first
    [series.data],
  );
  const pager = usePagination(points, PAGE_SIZE);

  if (series.isLoading) return <Skeleton className="h-48" />;

  if (points.length === 0) {
    return (
      <EmptyState
        title="No archived cycles yet for this miner"
        hint="The backend stores a snapshot each completed cycle (~every 1.75h). Metrics fill in here as cycles accumulate."
      />
    );
  }

  return (
    <>
      <Table>
        <THead>
          <tr>
            <Th>Cycle</Th>
            <Th align="right">Rank</Th>
            <Th align="right">Chain weight</Th>
            <Th align="right">Incentive</Th>
            <Th align="right">Val loss (avg)</Th>
            <Th align="right">Score (avg)</Th>
            <Th align="right">Baseline</Th>
            <Th align="right">Cohort</Th>
          </tr>
        </THead>
        <TBody>
          {pager.pageItems.map((p) => {
            const isOpen = open === p.cycle;
            const d = deltaByCycle.get(p.cycle);
            return (
              <Fragment key={p.cycle}>
                <tr
                  onClick={() => setOpen(isOpen ? null : p.cycle)}
                  className="cursor-pointer border-b border-border/50 align-top transition-colors hover:bg-bg-hover"
                >
                  <Td className="num whitespace-nowrap text-slate-300">
                    <span className={cn('mr-1.5 inline-block text-[8px] text-fg-faint transition-transform', isOpen && 'rotate-90')}>▶</span>
                    {p.cycle}
                  </Td>
                  <DeltaCell
                    text={p.rank != null ? `#${p.rank}` : '—'}
                    delta={d?.rank}
                    better="lower"
                    digits={0}
                    valueClass="font-semibold text-accent"
                  />
                  <DeltaCell text={fmtWeight(p.chain_weight)} delta={d?.chain_weight} better="higher" digits={4} />
                  <Td align="right" className="num text-slate-200">{p.incentive != null ? fmtNum(p.incentive, 3) : '—'}</Td>
                  <DeltaCell text={fmtLoss(p.val_loss_mean)} delta={d?.val_loss_mean} better="lower" digits={4} />
                  <DeltaCell text={p.score_mean != null ? fmtNum(p.score_mean, 3) : '—'} delta={d?.score_mean} better="higher" digits={3} />
                  <Td align="right" className="num text-slate-400">{fmtLoss(p.baseline_loss)}</Td>
                  <Td align="right" className="num text-slate-400">{p.cohort ?? '—'}</Td>
                </tr>
                {isOpen && (
                  <tr className="border-b border-border/50 bg-bg-inset/40">
                    <td colSpan={8} className="px-4 py-3">
                      <PerValidator point={p} validators={validators} />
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
      />
      <p className="mt-2 px-5 text-2xs text-slate-500">
        Click a cycle to see each validator&apos;s individual values. “Val loss (avg)” / “Score
        (avg)” are the mean across the validators that scored the miner that cycle.
      </p>
    </>
  );
}

/** The individual per-validator values for a cycle, plus the average row they reduce to. */
function PerValidator({ point, validators }: { point: CyclePoint; validators: Validator[] }) {
  const slots = useMemo(() => {
    const s = new Set<string>();
    validators.forEach((v) => s.add(String(v.slot)));
    Object.keys(point.per_validator ?? {}).forEach((k) => s.add(k));
    return [...s].sort((x, y) => Number(x) - Number(y));
  }, [point, validators]);

  const meta = (slot: string) => validators.find((v) => String(v.slot) === slot);

  const cell = (n: number | null | undefined, fmt: (v: number) => string) =>
    n == null ? <span className="text-slate-600">—</span> : <span className="text-slate-300">{fmt(n)}</span>;

  return (
    <table className="w-full text-2xs">
      <thead>
        <tr className="text-fg-faint">
          <th className="py-1 text-left font-medium uppercase tracking-wide">Validator</th>
          <th className="py-1 text-right font-medium uppercase tracking-wide">Val loss</th>
          <th className="py-1 text-right font-medium uppercase tracking-wide">Score (avg)</th>
          <th className="py-1 text-right font-medium uppercase tracking-wide">Score (latest)</th>
          <th className="py-1 text-right font-medium uppercase tracking-wide">Weight</th>
        </tr>
      </thead>
      <tbody>
        {slots.map((slot) => {
          const s = point.per_validator?.[slot] as ValidatorScore | undefined;
          const m = meta(slot);
          return (
            <tr key={slot}>
              <td className="py-1">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: m?.color ?? '#64748b' }} />
                  {m?.name ?? `slot ${slot}`}
                </span>
              </td>
              <td className="num py-1 text-right">{cell(s?.val_loss, (v) => fmtLoss(v))}</td>
              <td className="num py-1 text-right">{cell(s?.score_avg, (v) => fmtNum(v, 3))}</td>
              <td className="num py-1 text-right">{cell(s?.score_latest, (v) => fmtNum(v, 3))}</td>
              <td className="num py-1 text-right">{cell(s?.weight_submitted, (v) => fmtWeight(v))}</td>
            </tr>
          );
        })}
        {/* Average row — what the validators above reduce to. */}
        <tr className="border-t border-slate-700">
          <td className="py-1 font-semibold text-slate-300">Average</td>
          <td className="num py-1 text-right font-semibold text-white">{fmtLoss(point.val_loss_mean)}</td>
          <td className="num py-1 text-right font-semibold text-white">{point.score_mean != null ? fmtNum(point.score_mean, 3) : '—'}</td>
          <td className="num py-1 text-right text-slate-600">—</td>
          <td className="num py-1 text-right text-slate-600">—</td>
        </tr>
      </tbody>
    </table>
  );
}
