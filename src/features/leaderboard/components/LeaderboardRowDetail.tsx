import { type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CopyButton } from '@/components/ui/CopyButton';
import { Badge } from '@/components/ui/Badge';
import { Delta } from '@/components/ui/Delta';
import { fmtWeight, fmtLoss } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { DerivedRow, Validator } from '../utils/deriveRow';
import type { ValidatorMetric } from '@/api/types/leaderboard';

/**
 * Inline, expand-downwards detail for a leaderboard row: a card-based score
 * breakdown on the left, validator attribution + identity on the right.
 */
export function LeaderboardRowDetail({
  row,
  validators,
}: {
  row: DerivedRow;
  validators: Validator[];
}) {
  const raw = row.raw;
  const inAssignment = row.assignedCount > 0;
  const nameBySlot = new Map(validators.map((v) => [v.slot, v.name]));
  const nameFor = (slot: number) => nameBySlot.get(slot) ?? `slot ${slot}`;

  // Evaluating validators, in column order; split into successful vs missed.
  const evaluating = validators
    .map((v) => row.metricBySlot.get(v.slot))
    .filter((m): m is ValidatorMetric => m !== undefined);
  const scoredBy = evaluating
    .filter((m) => m.eval_status_code === 0)
    .map((m) => nameFor(m.validator_slot));
  const missed = evaluating
    .filter((m) => m.eval_status_code !== 0)
    .map((m) => ({ name: nameFor(m.validator_slot), reason: m.eval_status_label }));
  const total = evaluating.length;
  const full = total > 0 && scoredBy.length === total;

  const hfHref =
    raw.hf_repo_id != null
      ? `https://huggingface.co/${raw.hf_repo_id}${raw.hf_revision ? `/tree/${raw.hf_revision}` : ''}`
      : null;
  const hfText = raw.hf_repo_id
    ? `${raw.hf_repo_id}${raw.hf_revision ? `@${raw.hf_revision}` : ''}`
    : null;

  return (
    <div className="grid gap-x-8 gap-y-4 bg-bg-inset/40 px-4 py-4 lg:grid-cols-[minmax(0,840px)_minmax(0,1fr)]">
      {/* Score breakdown */}
      <section>
        <SectionTitle>Score breakdown</SectionTitle>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <MetricCard label="Chain weight">
            <span className="text-up">{fmtWeight(row.chainWeight)}</span>
          </MetricCard>
          <MetricCard label="Δloss (baseline−val)">
            <Delta value={row.deltaLoss} digits={4} />
          </MetricCard>
          <MetricCard label="val_loss">
            <span className="text-fg">{fmtLoss(row.valLoss)}</span>
          </MetricCard>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
          <span>
            UID: <span className="num text-fg">{row.uid}</span>
          </span>
          <span>
            in_assignment:{' '}
            <span className={inAssignment ? 'text-up' : 'text-fg-faint'}>
              {inAssignment ? 'yes' : 'no'}
            </span>
          </span>
        </div>
      </section>

      {/* Scored by + missed + identity */}
      <section className="space-y-3">
        <div>
          <SectionTitle>
            <span className="inline-flex items-center gap-2">
              Scored by
              {total > 0 && (
                <Badge tone={full ? 'up' : 'warn'}>
                  {full ? 'full' : 'partial'} · {scoredBy.length}/{total}
                </Badge>
              )}
            </span>
          </SectionTitle>
          {scoredBy.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {scoredBy.map((name, i) => (
                <Badge key={`${name}-${i}`} tone="accent">
                  {name}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-2xs text-fg-faint">no successful evals</span>
          )}
        </div>

        {missed.length > 0 && (
          <div>
            <SectionTitle>Missed evals</SectionTitle>
            <div className="space-y-1">
              {missed.map((m, i) => (
                <div key={`${m.name}-${i}`} className="flex items-center gap-1.5 text-xs">
                  <span className="text-fg">{m.name}</span>
                  <span className="text-fg-faint">·</span>
                  <span className="num text-down">{m.reason}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <SectionTitle>Identity</SectionTitle>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="shrink-0 text-fg-faint">hotkey:</span>
              <span className="num whitespace-nowrap text-fg">{raw.hotkey}</span>
              <CopyButton value={raw.hotkey} className="shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-fg-faint">checkpoint:</span>
              {hfHref && hfText ? (
                <a
                  href={hfHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5"
                >
                  <Badge tone="warn">HF</Badge>
                  <span className="num text-warn hover:underline">{hfText}</span>
                </a>
              ) : (
                <span className="text-2xs text-fg-faint">
                  {raw.committed_this_cycle
                    ? 'committed — repo not reported by API'
                    : 'no new commit this cycle'}
                </span>
              )}
            </div>
          </div>
          <Link
            to={`/miner/${row.uid}`}
            onClick={(e) => e.stopPropagation()}
            className="mt-2 inline-block text-2xs uppercase tracking-wide text-accent hover:underline"
          >
            Open full view · trends →
          </Link>
        </div>
      </section>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-2xs font-medium uppercase tracking-wide text-fg-muted">{children}</h3>
  );
}

function MetricCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={cn('rounded-md border border-border bg-bg-raised px-3 py-2.5')}>
      <div className="text-2xs uppercase tracking-wide text-fg-muted">{label}</div>
      <div className="num mt-1 text-xl leading-tight">{children}</div>
    </div>
  );
}
