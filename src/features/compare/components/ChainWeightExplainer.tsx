import { ArrowRight } from 'lucide-react';
import { fmtWeight } from '@/lib/format';
import { COLOR_A, COLOR_B } from '../utils';
import type { DerivedRow, Validator } from '@/features/leaderboard/utils/deriveRow';

/** Explains how per-validator submitted weights become the on-chain chain weight,
 *  worked through for the two compared miners. */
export function ChainWeightExplainer({
  a,
  b,
  validators,
}: {
  a: DerivedRow | null;
  b: DerivedRow | null;
  validators: Validator[];
}) {
  return (
    <div className="space-y-4">
      {/* Formula */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-4">
        <p className="num text-center text-sm text-slate-200">
          chainWeight<sub className="text-slate-500">i</sub> = normalize
          <span className="text-slate-500">(</span>
          <span className="text-blue-300"> Σ</span>
          <sub className="text-slate-500">j</sub> stake
          <sub className="text-slate-500">j</sub> · W
          <sub className="text-slate-500">j,i</sub>
          <span className="text-slate-500"> )</span>
        </p>
        <p className="mt-2 text-center text-2xs text-slate-500">
          W<sub>j,i</sub> = weight validator j submitted for miner i · stake<sub>j</sub> = that
          validator&apos;s stake · normalized so the network&apos;s weights sum to ~1
        </p>
      </div>

      {/* Pipeline */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {['per-validator weights Wⱼᵢ', 'weight by validator stake', 'sum across validators', 'normalize network-wide', 'chain weight → rank'].map(
          (s, i, arr) => (
            <div key={s} className="flex items-center gap-2">
              <span className="rounded-lg border border-slate-700 bg-slate-950/40 px-2.5 py-1.5 text-slate-300">
                {s}
              </span>
              {i < arr.length - 1 && <ArrowRight size={14} className="text-slate-600" />}
            </div>
          ),
        )}
      </div>

      {/* Worked through for each compared miner */}
      <div className="grid gap-3 lg:grid-cols-2">
        <MinerWork row={a} validators={validators} color={COLOR_A} side="A" />
        <MinerWork row={b} validators={validators} color={COLOR_B} side="B" />
      </div>

      <p className="text-2xs leading-relaxed text-slate-500">
        Higher-stake validators pull the result toward the weight <em>they</em> set — which is why
        chain weight isn&apos;t the simple average of the weights below. The exact per-validator
        stake isn&apos;t exposed by the public API, so the dashboard shows the resulting chain weight
        and the weights that feed it, not a from-scratch recomputation.
      </p>
    </div>
  );
}

function MinerWork({
  row,
  validators,
  color,
  side,
}: {
  row: DerivedRow | null;
  validators: Validator[];
  color: string;
  side: string;
}) {
  if (!row) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-2xs text-slate-600">
        Miner {side} not in the current snapshot.
      </div>
    );
  }
  const contributors = validators
    .map((v) => ({ v, w: row.metricBySlot.get(v.slot)?.weight_submitted ?? null }))
    .filter((x) => x.w != null && Math.abs(x.w) > 0.00005);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="num text-sm font-semibold" style={{ color }}>
          Miner {row.uid}
        </span>
        <span className="num text-sm font-bold text-white">{fmtWeight(row.chainWeight)}</span>
      </div>
      {contributors.length === 0 ? (
        <p className="text-2xs text-slate-500">No validator submitted weight this cycle.</p>
      ) : (
        <div className="space-y-1.5">
          {contributors.map(({ v, w }) => (
            <div key={v.slot} className="flex items-center justify-between text-2xs">
              <span className="flex items-center gap-1.5 text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: v.color }} />
                {v.name}
              </span>
              <span className="num text-slate-300">{fmtWeight(w)}</span>
            </div>
          ))}
          <div className="mt-1 flex items-center justify-between border-t border-slate-800 pt-1.5 text-2xs">
            <span className="text-slate-500">stake-weighted + normalized →</span>
            <span className="num font-semibold text-white">{fmtWeight(row.chainWeight)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
