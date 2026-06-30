import { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { useLeaderboard } from '@/features/leaderboard/api';
import {
  deriveRows,
  countActiveValidators,
  validatorsFromHealth,
} from '@/features/leaderboard/utils/deriveRow';
import { useAuth } from '@/features/auth/context';
import { useMinerHistory } from '@/features/miner/api';
import { HeadToHead } from './components/HeadToHead';
import { CompareTrends } from './components/CompareTrends';
import { ValidatorBreakdown } from './components/ValidatorBreakdown';
import { ChainWeightExplainer } from './components/ChainWeightExplainer';
import { CycleArchive } from './components/CycleArchive';
import { RankingExplainer } from './components/RankingExplainer';
import { COLOR_A, COLOR_B, COMPARE_METRICS, computeIndicatorRanks } from './utils';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { EmptyState } from '@/components/feedback/EmptyState';
import { env } from '@/config/env';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function ComparePage() {
  useDocumentTitle('Compare · Connito SN102');
  const { session } = useAuth();
  const lb = useLeaderboard();
  const [uidA, setUidA] = useState('');
  const [uidB, setUidB] = useState('');

  const derived = useMemo(() => {
    if (!lb.data) return null;
    const validatorTotal =
      countActiveValidators(lb.data.meta.validator_health) || lb.data.data.subnet.validator_count;
    const rows = deriveRows(
      lb.data.data.leaderboard,
      lb.data.data.round.baseline_loss,
      validatorTotal,
    );
    return {
      rows,
      validators: validatorsFromHealth(lb.data.meta.validator_health),
      baseline: lb.data.data.round.baseline_loss,
      ranks: computeIndicatorRanks(rows, COMPARE_METRICS),
    };
  }, [lb.data]);

  // Default miner A to the operator's own miner (by hotkey) or the env default.
  useEffect(() => {
    if (uidA || !derived) return;
    const mine = session ? derived.rows.find((r) => r.raw.hotkey === session.hotkey) : undefined;
    setUidA(String(mine?.uid ?? env.defaultMinerUid));
  }, [derived, session, uidA]);

  const rowA = derived?.rows.find((r) => r.uid === Number(uidA)) ?? null;
  const rowB = derived?.rows.find((r) => r.uid === Number(uidB)) ?? null;

  const histA = useMinerHistory(uidA);
  const histB = useMinerHistory(uidB);

  if (lb.isError) {
    return (
      <div className="px-7 py-5">
        <ErrorState error={lb.error} onRetry={() => lb.refetch()} title="Failed to load miners" />
      </div>
    );
  }

  return (
    <div className="space-y-5 px-7 py-5">
      <div className="leading-tight">
        <h1 className="text-xl font-bold text-slate-100">Compare miners</h1>
        <p className="text-sm text-slate-500">
          Put your miner head-to-head with another and see exactly which metrics drive the gap.
        </p>
      </div>

      {/* Pickers */}
      <div className="flex flex-wrap items-end gap-3">
        <Picker label="Your miner (A)" color={COLOR_A} value={uidA} onChange={setUidA} />
        <button
          type="button"
          onClick={() => {
            setUidA(uidB);
            setUidB(uidA);
          }}
          title="Swap A and B"
          className="mb-0.5 rounded-lg border border-slate-700 p-2 text-slate-400 transition-colors hover:text-slate-200"
        >
          <ArrowLeftRight size={16} />
        </button>
        <Picker label="Compare with (B)" color={COLOR_B} value={uidB} onChange={setUidB} />
      </div>

      {lb.isLoading || !derived ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : !uidB ? (
        <EmptyState
          title="Pick a miner to compare"
          hint="Enter a UID in “Compare with (B)” — try a top-ranked miner from the leaderboard."
        />
      ) : (
        <>
          <HeadToHead a={rowA} b={rowB} uidA={uidA} uidB={uidB} ranks={derived.ranks} />

          <Panel title="Rank movement by cycle (archived)">
            <CycleArchive uidA={uidA} uidB={uidB} validators={derived.validators} />
          </Panel>

          <Panel title="Per-cycle trends">
            <CompareTrends
              histA={histA.data?.data.series}
              histB={histB.data?.data.series}
              uidA={uidA}
              uidB={uidB}
              baseline={derived.baseline}
            />
          </Panel>

          <Panel title="Per-validator scoring (current cycle)" bodyClassName="p-0">
            <ValidatorBreakdown a={rowA} b={rowB} validators={derived.validators} />
          </Panel>

          <Panel title="How chain weight is calculated">
            <ChainWeightExplainer a={rowA} b={rowB} validators={derived.validators} />
          </Panel>

          <Panel title="How the final ranking is decided">
            <RankingExplainer a={rowA} b={rowB} />
          </Panel>
        </>
      )}
    </div>
  );
}

function Picker({
  label,
  color,
  value,
  onChange,
}: {
  label: string;
  color: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-2xs uppercase tracking-wide text-slate-500">{label}</span>
      <div
        className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2"
        style={{ borderLeftColor: color, borderLeftWidth: 3 }}
      >
        <span className="text-2xs text-slate-500">UID</span>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, ''))}
          inputMode="numeric"
          placeholder="—"
          className="num w-20 bg-transparent text-slate-100 outline-none placeholder:text-slate-600"
        />
      </div>
    </label>
  );
}
