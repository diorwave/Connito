import { useCountdown } from '@/hooks/useCountdown';
import { blocksToSeconds, fmtTimer } from '@/lib/time';
import { cn } from '@/lib/cn';

/**
 * Live ticking countdown to the end of the current phase, estimated from the
 * blocks remaining × block time. Ticks every second; re-anchors when a new
 * snapshot lowers `blocksRemaining`.
 */
export function PhaseCountdown({
  blocksRemaining,
  className,
}: {
  blocksRemaining: number;
  className?: string;
}) {
  const seconds = useCountdown(blocksToSeconds(blocksRemaining));
  return <span className={cn('num tabular-nums', className)}>{fmtTimer(seconds)}</span>;
}
