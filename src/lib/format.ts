/** Pure number/string formatters. No React, no side effects. */

/** Render a nullable number with fixed precision, or a dash placeholder. */
export function fmtNum(value: number | null | undefined, digits = 2, placeholder = '—'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return placeholder;
  return value.toFixed(digits);
}

/** Compact fixed-point used for losses/scores. */
export function fmtLoss(value: number | null | undefined): string {
  return fmtNum(value, 4);
}

/** Weights/incentive shown to 4 dp; tiny non-zero values collapse to "~0". */
export function fmtWeight(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  if (value === 0) return '0.0000';
  if (Math.abs(value) < 0.00005) return '~0';
  return value.toFixed(4);
}

/** Percentage from a 0..1 fraction. */
export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}

/** Thousands-separated integer. */
export function fmtInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return Math.round(value).toLocaleString('en-US');
}

/** Signed delta, e.g. "+0.0421" / "-0.0030". */
export function fmtDelta(value: number | null | undefined, digits = 4): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}`;
}

/** Truncate a long identifier (hotkey, repo hash) keeping head and tail. */
export function truncateMiddle(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

/** Direction of a delta for coloring: 1 up, -1 down, 0 flat. */
export type Trend = 1 | 0 | -1;
export function trendOf(value: number | null | undefined): Trend {
  if (value === null || value === undefined || !Number.isFinite(value) || value === 0) return 0;
  return value > 0 ? 1 : -1;
}
