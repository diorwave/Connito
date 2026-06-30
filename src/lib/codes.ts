/**
 * Pure helpers for eval-status codes. The authoritative integer→label map is
 * fetched once from /api/v3/eval-status-codes (see features/leaderboard/api.ts
 * useStatusCodes) and cached forever. This module only interprets it — it holds
 * a small static fallback so the UI degrades gracefully before that load lands.
 */

export type StatusCodeMap = Record<string, string>;

/** Fallback mirror of the contract at first load. The API is the source of truth. */
export const FALLBACK_STATUS_CODES: StatusCodeMap = {
  '0': 'ok',
  '1': 'non_finite_loss',
  '2': 'statedict_parse_failed',
  '3': 'signature_invalid',
  '4': 'hash_mismatch',
  '5': 'expert_group_or_nan',
  '6': 'no_chain_commit',
  '7': 'download_failed',
  '8': 'oom',
  '9': 'timeout',
  '10': 'deadline_exceeded',
  '11': 'rpc_error',
  '99': 'unknown',
};

export type CodeSeverity = 'ok' | 'error' | 'unknown';

/** code 0 == ok; 99/unknown == unknown; everything else is an error. */
export function severityOf(code: number | null | undefined): CodeSeverity {
  if (code === 0) return 'ok';
  if (code === null || code === undefined || code === 99) return 'unknown';
  return 'error';
}

/** Resolve a raw code to a human label using the (possibly partial) map. */
export function labelForCode(
  code: number | null | undefined,
  map: StatusCodeMap = FALLBACK_STATUS_CODES,
): string {
  if (code === null || code === undefined) return 'no_data';
  return map[String(code)] ?? FALLBACK_STATUS_CODES[String(code)] ?? `code_${code}`;
}

/** Turn a snake_case status label into display text: "non_finite_loss" → "Non finite loss". */
export function humanizeLabel(label: string): string {
  const s = label.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
