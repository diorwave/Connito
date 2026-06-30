import { fmtDelta, trendOf } from '@/lib/format';
import { cn } from '@/lib/cn';

/**
 * Colored signed number: green when up/positive, red when down/negative.
 * `invert` flips the color mapping for metrics where lower is better (e.g. loss).
 */
export function Delta({
  value,
  digits = 4,
  invert = false,
  className,
}: {
  value: number | null | undefined;
  digits?: number;
  invert?: boolean;
  className?: string;
}) {
  const t = trendOf(value);
  const tone = t === 0 ? 'text-fg-muted' : (invert ? -t : t) > 0 ? 'text-up' : 'text-down';
  return <span className={cn('num', tone, className)}>{fmtDelta(value, digits)}</span>;
}
