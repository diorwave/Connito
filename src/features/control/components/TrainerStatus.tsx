import { useControlStatus } from '../api';
import { StatusPill, type PillStatus } from '@/components/ui/StatusPill';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';

/** Live miner/trainer status from the backend's GET /control/status. */
export function TrainerStatus() {
  const { data, isLoading, isError, error, isFetching } = useControlStatus(true);

  if (isLoading) return <Skeleton className="h-16" />;

  const detail =
    isError && error instanceof Error
      ? error.message
      : (data?.error ?? data?.raw ?? '');

  // SSH connected & authenticated, but the action token wasn't understood: either the
  // login shell ran it literally ("command not found") or the forced-command wrapper
  // rejected it. That's a miner-side setup gap, NOT an unreachable host.
  const wrapperMissing = /command not found|unrecognized action/i.test(detail);

  let pill: { status: PillStatus; label: string };
  if (!isError && data?.reachable === false && wrapperMissing) {
    pill = { status: 'warn', label: 'Control command not installed on miner' };
  } else if (isError || !data?.reachable) {
    pill = { status: 'error', label: 'Miner unreachable' };
  } else if (data.trainer_up === true) {
    pill = { status: 'ok', label: 'Trainer running' };
  } else if (data.trainer_up === false) {
    pill = { status: 'warn', label: 'Trainer stopped' };
  } else {
    pill = { status: 'unknown', label: 'Trainer status unknown' };
  }

  return (
    <div
      className={cn(
        'rounded-md border px-4 py-3',
        pill.status === 'ok'
          ? 'border-up/30 bg-up/5'
          : pill.status === 'error'
            ? 'border-down/30 bg-down/5'
            : 'border-warn/30 bg-warn/5',
      )}
    >
      <div className="flex items-center justify-between">
        <StatusPill status={pill.status} label={pill.label} pulse={isFetching} />
        <span className="num text-2xs text-fg-faint">via SSH</span>
      </div>
      {detail && (
        <pre className="num mt-2 max-h-24 overflow-auto whitespace-pre-wrap text-2xs text-fg-faint">
          {detail}
        </pre>
      )}
      {wrapperMissing && (
        <p className="mt-2 text-2xs text-fg-muted">
          SSH login works — the miner just has no control command. Install{' '}
          <span className="num text-fg">dashboard-cmd.sh</span> on the miner and bind it to
          this key as a forced command (see apps/api/scripts/dashboard-cmd.sh).
        </p>
      )}
    </div>
  );
}
