import { StatCard } from '@/components/ui/StatCard';
import { Delta } from '@/components/ui/Delta';
import { SubmissionStatus } from '@/features/leaderboard/components/SubmissionStatus';
import { fmtWeight, fmtLoss, fmtNum, trendOf } from '@/lib/format';
import type { DerivedRow } from '@/features/leaderboard/utils/deriveRow';
import type { StatusCodeMap } from '@/lib/codes';

/** Current snapshot metrics for one miner, drawn from the leaderboard derivation. */
export function MinerStatCards({
  derived,
  codes,
}: {
  derived: DerivedRow;
  codes: StatusCodeMap | undefined;
}) {
  const deltaTone =
    trendOf(derived.deltaLoss) > 0 ? 'up' : trendOf(derived.deltaLoss) < 0 ? 'down' : 'default';

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
      <StatCard
        label="Network rank"
        value={`#${derived.rank}`}
        sub={`cohort ${derived.cohort}`}
        tone="accent"
      />
      <StatCard
        label="Chain weight"
        value={fmtWeight(derived.chainWeight)}
        sub={`incentive ${fmtNum(derived.incentive, 4)}`}
      />
      <StatCard label="Score (avg)" value={fmtNum(derived.score, 3)} />
      <StatCard
        label="Δ vs baseline"
        value={<Delta value={derived.deltaLoss} digits={4} />}
        tone={deltaTone}
        sub="baseline − val_loss"
      />
      <StatCard label="Val loss" value={fmtLoss(derived.valLoss)} sub="mean across validators" />
      <StatCard
        label="Submission"
        value={<SubmissionStatus code={derived.statusCode} codes={codes} />}
        sub={`${derived.scoredByCount}/${derived.validatorTotal} scored · ${derived.committedThisCycle ? 'committed' : 'no commit'}`}
        mono={false}
      />
    </div>
  );
}
