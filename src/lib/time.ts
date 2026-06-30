/** Pure time/block helpers. No React. */

import { BLOCK_TIME_SECONDS } from '@/config/constants';

/** Format a unix-seconds timestamp as a short local time, e.g. "14:32". */
export function fmtClock(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Format a unix-seconds timestamp as "Jun 23 14:32". */
export function fmtDateTime(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Human "x ago" / "in x" relative to now, from a unix-seconds timestamp. */
export function fmtRelative(unixSeconds: number, nowMs = Date.now()): string {
  return fmtDuration(nowMs / 1000 - unixSeconds, true);
}

/** Render a duration (seconds) compactly: "3m", "1h 4m", "2d 3h". */
export function fmtDuration(seconds: number, signed = false): string {
  const abs = Math.abs(Math.round(seconds));
  let body: string;
  if (abs < 60) body = `${abs}s`;
  else if (abs < 3600) body = `${Math.floor(abs / 60)}m`;
  else if (abs < 86400) {
    const h = Math.floor(abs / 3600);
    const m = Math.floor((abs % 3600) / 60);
    body = m ? `${h}h ${m}m` : `${h}h`;
  } else {
    const d = Math.floor(abs / 86400);
    const h = Math.floor((abs % 86400) / 3600);
    body = h ? `${d}d ${h}h` : `${d}d`;
  }
  if (!signed) return body;
  return seconds >= 0 ? `${body} ago` : `in ${body}`;
}

/** Estimate seconds until a target block, given the current head block. */
export function blocksToSeconds(blocks: number): number {
  return blocks * BLOCK_TIME_SECONDS;
}

/** Clock-style countdown: "M:SS" under an hour, "H:MM:SS" beyond. */
export function fmtTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
