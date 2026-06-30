import { memo } from 'react';
import { Td } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { PinButton } from '@/components/ui/PinButton';
import { LeaderboardRowDetail } from './LeaderboardRowDetail';
import { fmtWeight, fmtLoss } from '@/lib/format';
import { cn } from '@/lib/cn';
import { validatorEmptyReason, type DerivedRow, type Validator } from '../utils/deriveRow';
import type { ValidatorMetric } from '@/api/types/leaderboard';

interface Props {
  row: DerivedRow;
  validators: Validator[];
  validatorsSig: string;
  highlight: boolean;
  expanded: boolean;
  colSpan: number;
  onToggle: (uid: number) => void;
  /** Pins: shown only when logged in. `pinned` ⇒ this row floats to the top. */
  pinned: boolean;
  canPin: boolean;
  onTogglePin: (uid: number) => void;
}

/** Gold / silver / bronze styling for the top-3 chain-weight ranks. */
const MEDAL: Record<number, { row: string; text: string; glyph: string }> = {
  1: { row: 'border-l-2 border-l-warn bg-warn/[0.06]', text: 'text-warn', glyph: '👑' },
  2: { row: 'border-l-2 border-l-fg-muted bg-fg-muted/[0.06]', text: 'text-fg-muted', glyph: '🥈' },
  3: { row: 'border-l-2 border-l-[#cd7f32] bg-[#cd7f32]/[0.06]', text: 'text-[#cd7f32]', glyph: '🥉' },
};

/** Muted gray for zero/none cells (matches --fg-faint). */
const GRAY = '#56616f';

function LeaderboardRowInner({
  row,
  validators,
  highlight,
  expanded,
  colSpan,
  onToggle,
  pinned,
  canPin,
  onTogglePin,
}: Props) {
  const medal = MEDAL[row.rank];
  const hfHref = row.hfRepo
    ? `https://huggingface.co/${row.hfRepo}${row.hfRevision ? `/tree/${row.hfRevision}` : ''}`
    : null;

  return (
    <>
      <tr
        onClick={() => onToggle(row.uid)}
        aria-expanded={expanded}
        className={cn(
          'cursor-pointer border-b border-border/50 transition-colors hover:bg-bg-hover',
          medal?.row,
          row.immunity && 'border-l-2 border-l-warn bg-warn/10',
          highlight && !medal && !row.immunity && 'bg-accent/5',
          // Pinned rows: subtle accent tint + left border (non-medal/immune rows).
          pinned && 'bg-accent/[0.06]',
          pinned && !medal && !row.immunity && 'border-l-2 border-l-accent',
          expanded && 'bg-bg-hover',
        )}
      >
        <Td
          align="left"
          className={cn('num whitespace-nowrap', medal ? `${medal.text} font-medium` : 'text-fg-muted')}
        >
          <span className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                'text-[8px] leading-none text-fg-faint transition-transform',
                expanded && 'rotate-90',
              )}
              aria-hidden
            >
              ▶
            </span>
            {medal && <span className="text-[11px] leading-none">{medal.glyph}</span>}
            {row.rank}
          </span>
        </Td>
        <Td className="whitespace-nowrap">
          <div className="flex items-center gap-2">
            {canPin && (
              <PinButton pinned={pinned} onToggle={() => onTogglePin(row.uid)} />
            )}
            <span className="num text-accent">{row.uid}</span>
            <CohortBadge cohort={row.cohort} />
            {row.immunity && (
              <Badge tone="warn" className="text-warn">
                immune
              </Badge>
            )}
          </div>
        </Td>
        <Td className="whitespace-nowrap !pl-1">
          <div className="flex items-center gap-2">
            <span className="num whitespace-nowrap text-2xs text-fg-muted" title={row.raw.hotkey}>
              {`${row.raw.hotkey.slice(0, 4)}...${row.raw.hotkey.slice(-4)}`}
            </span>
            {hfHref && (
              <a
                href={hfHref}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                title={`${row.hfRepo}${row.hfRevision ? `@${row.hfRevision}` : ''}`}
              >
                <Badge tone="warn" className="cursor-pointer hover:border-warn hover:text-warn">
                  HF
                </Badge>
              </a>
            )}
          </div>
        </Td>

        {/* One weight·loss (or eval-failure) cell per validator. */}
        {validators.map((v) => (
          <ValidatorCell key={v.slot} metric={row.metricBySlot.get(v.slot)} validator={v} />
        ))}
      </tr>

      {expanded && (
        <tr className={cn('border-b border-border/50', medal?.row)}>
          <td colSpan={colSpan} className="p-0">
            <LeaderboardRowDetail row={row} validators={validators} />
          </td>
        </tr>
      )}
    </>
  );
}

/** Cohort-group chip (A/B/C/tail/none) shown next to the UID. */
function CohortBadge({ cohort }: { cohort: string }) {
  const tone: 'up' | 'accent' | 'neutral' =
    cohort === 'A' ? 'up' : cohort === 'B' ? 'accent' : 'neutral';
  const dim = cohort === 'tail' || cohort === 'none';
  return (
    <Badge tone={tone} className={dim ? 'opacity-60' : undefined}>
      {cohort}
    </Badge>
  );
}

/** A single validator's result for this miner: weight·loss, or the eval-failure reason. */
function ValidatorCell({ metric, validator }: { metric: ValidatorMetric | undefined; validator: Validator }) {
  const color = validator.color;
  if (!metric) {
    // No per-miner shard from this validator. Keep the cell clean ("—") like the
    // reference dashboard; the WHY (inactive / unconfigured / stale) is shown once
    // in the column header + the stale banner, not repeated down every row.
    const reason = validatorEmptyReason(validator);
    return (
      <Td align="left" title={reason?.title ?? 'No data from this validator in the current snapshot'}>
        <div className="w-full max-w-[190px]">
          <p className="num text-sm text-slate-600">—</p>
          <p className="num mt-1 text-2xs text-slate-600">loss —</p>
          <div className="mt-2 h-1 rounded-full bg-black/50" />
        </div>
      </Td>
    );
  }

  if (metric.eval_status_code !== 0) {
    return (
      <Td align="left" title={`eval failed: ${metric.eval_status_label}`}>
        <span className="num text-2xs font-bold text-down">{metric.eval_status_label}</span>
      </Td>
    );
  }

  const weight = metric.weight_submitted;
  // Gray out validators with no submitted weight (0 or none).
  const zeroish = weight === null || Math.abs(weight) < 0.00005;
  const cellColor = zeroish ? GRAY : color;
  const boldClass = zeroish ? 'font-semibold' : 'font-bold';
  const barPct = weight !== null ? Math.min(100, Math.max(0, weight * 100)) : 0;

  return (
    <Td align="left">
      <div className="w-full max-w-[190px]">
        <p className={cn('num text-sm', boldClass)} style={{ color: cellColor }}>
          {fmtWeight(weight)}
        </p>
        <p className={cn('num mt-1 text-2xs', boldClass)} style={{ color: cellColor }}>
          loss {fmtLoss(metric.val_loss)}
        </p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/60">
          <div
            className="h-full rounded-full"
            style={{
              width: `${barPct}%`,
              backgroundColor: cellColor,
              boxShadow: zeroish ? undefined : `0 0 12px ${cellColor}`,
            }}
          />
        </div>
      </div>
    </Td>
  );
}

/** Memoized: only re-render a row when its displayed values change. */
export const LeaderboardRow = memo(LeaderboardRowInner, (prev, next) => {
  if (
    prev.highlight !== next.highlight ||
    prev.expanded !== next.expanded ||
    prev.colSpan !== next.colSpan ||
    prev.validatorsSig !== next.validatorsSig ||
    prev.onToggle !== next.onToggle ||
    prev.pinned !== next.pinned ||
    prev.canPin !== next.canPin ||
    prev.onTogglePin !== next.onTogglePin
  ) {
    return false;
  }
  return prev.row.sig === next.row.sig;
});
