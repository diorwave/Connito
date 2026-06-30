import { StatusPill, type PillStatus } from '@/components/ui/StatusPill';
import { labelForCode, severityOf, humanizeLabel, type StatusCodeMap } from '@/lib/codes';

const severityToPill: Record<ReturnType<typeof severityOf>, PillStatus> = {
  ok: 'ok',
  error: 'error',
  unknown: 'unknown',
};

/** Decodes an eval-status code into a colored pill, using the live codes map. */
export function SubmissionStatus({
  code,
  codes,
}: {
  code: number | null;
  codes: StatusCodeMap | undefined;
}) {
  const label = humanizeLabel(labelForCode(code, codes));
  return <StatusPill status={severityToPill[severityOf(code)]} label={label} />;
}
