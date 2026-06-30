import { ArrowRight } from 'lucide-react';
import { COLOR_A, COLOR_B } from '../utils';
import type { DerivedRow } from '@/features/leaderboard/utils/deriveRow';

const STEPS = [
  { label: 'val_loss', note: 'lower is better' },
  { label: 'Δ vs baseline', note: 'baseline − loss' },
  { label: 'score', note: 'per validator' },
  { label: 'weight', note: 'each validator submits' },
  { label: 'chain weight', note: 'stake-weighted' },
  { label: 'rank', note: 'final standing' },
];

/** Explains the scoring pipeline and points at where the two miners diverge most. */
export function RankingExplainer({ a, b }: { a: DerivedRow | null; b: DerivedRow | null }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-stretch gap-2">
        {STEPS.map((s, i) => (
          <div key={s.label} className="flex items-center gap-2">
            <div className="rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2 text-center">
              <div className="num text-xs font-semibold text-slate-200">{s.label}</div>
              <div className="text-2xs text-slate-500">{s.note}</div>
            </div>
            {i < STEPS.length - 1 && <ArrowRight size={14} className="text-slate-600" />}
          </div>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-slate-400">
        Each validator evaluates a miner's checkpoint and reports a <strong>val_loss</strong>. How
        far that beats the round&apos;s <strong>baseline_loss</strong> sets the miner&apos;s{' '}
        <strong>score</strong>; validators turn scores into submitted <strong>weights</strong>;
        those aggregate (stake-weighted) into the on-chain <strong>chain weight</strong>, and miners
        are ranked by it. So a rank gap traces back to a loss/score gap at one or more validators.
      </p>

      <Divergence a={a} b={b} />
    </div>
  );
}

function Divergence({ a, b }: { a: DerivedRow | null; b: DerivedRow | null }) {
  if (!a || !b) return null;

  const pairs: { key: string; label: string; a: number | null; b: number | null }[] = [
    { key: 'valLoss', label: 'val loss', a: a.valLoss, b: b.valLoss },
    { key: 'score', label: 'score', a: a.score, b: b.score },
    { key: 'chainWeight', label: 'chain weight', a: a.chainWeight, b: b.chainWeight },
    { key: 'incentive', label: 'incentive', a: a.incentive, b: b.incentive },
  ];

  let top: { label: string; rel: number } | null = null;
  for (const p of pairs) {
    if (p.a == null || p.b == null) continue;
    const denom = (Math.abs(p.a) + Math.abs(p.b)) / 2 || 1;
    const rel = Math.abs(p.a - p.b) / denom;
    if (!top || rel > top.rel) top = { label: p.label, rel };
  }
  if (!top) return null;

  const aAhead = a.rank > 0 && b.rank > 0 ? a.rank < b.rank : null;

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 text-xs text-slate-300">
      Biggest divergence is in <strong className="text-slate-100">{top.label}</strong> (
      {Math.round(top.rel * 100)}% apart) — that&apos;s where the standing gap mostly originates.
      {aAhead != null && (
        <>
          {' '}Currently{' '}
          <span className="font-semibold" style={{ color: aAhead ? COLOR_A : COLOR_B }}>
            miner {aAhead ? 'A' : 'B'}
          </span>{' '}
          ranks higher.
        </>
      )}
    </div>
  );
}
