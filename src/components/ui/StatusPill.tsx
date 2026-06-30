import { cn } from '@/lib/cn';

export type PillStatus = 'ok' | 'error' | 'warn' | 'unknown' | 'neutral';

const dotClasses: Record<PillStatus, string> = {
  ok: 'bg-up',
  error: 'bg-down',
  warn: 'bg-warn',
  unknown: 'bg-fg-faint',
  neutral: 'bg-fg-muted',
};

const textClasses: Record<PillStatus, string> = {
  ok: 'text-up',
  error: 'text-down',
  warn: 'text-warn',
  unknown: 'text-fg-faint',
  neutral: 'text-fg-muted',
};

/** A status dot + label. Optionally pulses (for "checking"/live states). */
export function StatusPill({
  status,
  label,
  pulse = false,
  className,
}: {
  status: PillStatus;
  label: string;
  pulse?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          dotClasses[status],
          pulse && 'animate-pulse',
        )}
      />
      <span className={cn('text-xs', textClasses[status])}>{label}</span>
    </span>
  );
}
