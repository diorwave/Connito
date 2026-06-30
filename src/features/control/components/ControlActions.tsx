import { useControlAction } from '../api';
import { Badge } from '@/components/ui/Badge';
import { ApiError } from '@/api/client';
import { cn } from '@/lib/cn';
import type { ControlActionName } from '@/api/types/control';

const ACTIONS: { action: ControlActionName; label: string; tone: string }[] = [
  { action: 'start_trainer', label: 'Start', tone: 'border-up/50 text-up hover:bg-up/10' },
  {
    action: 'restart_trainer',
    label: 'Restart',
    tone: 'border-accent-dim text-accent hover:bg-accent/10',
  },
  { action: 'stop_trainer', label: 'Stop', tone: 'border-down/50 text-down hover:bg-down/10' },
];

/** Control buttons reflecting idle → sending → done/failed. */
export function ControlActions() {
  const mutation = useControlAction();
  const inFlight = mutation.isPending ? mutation.variables : null;
  const result = mutation.data;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ACTIONS.map(({ action, label, tone }) => (
          <button
            key={action}
            type="button"
            onClick={() => mutation.mutate(action)}
            disabled={mutation.isPending}
            className={cn(
              'rounded border px-3 py-1.5 text-xs transition-colors disabled:opacity-40',
              tone,
            )}
          >
            {inFlight === action ? 'Sending…' : label}
          </button>
        ))}
      </div>

      {result && (
        <div className="flex items-center gap-2 text-xs">
          <span className="num text-fg-muted">{result.action}</span>
          <Badge tone={result.status === 'DONE' ? 'up' : 'down'}>{result.status}</Badge>
          {result.output && <span className="num text-2xs text-fg-faint">{result.output}</span>}
          {result.error && <span className="num text-2xs text-down">{result.error}</span>}
        </div>
      )}

      {mutation.isError && (
        <p className="text-2xs text-down">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : 'Action failed to reach the backend'}
        </p>
      )}
    </div>
  );
}
