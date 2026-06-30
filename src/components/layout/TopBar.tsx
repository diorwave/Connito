import { RefreshCcw, Sun, CircleUserRound } from 'lucide-react';
import { useLeaderboard } from '@/features/leaderboard/api';
import { useConnectionStatus } from '@/features/control/api';
import { fmtRelative } from '@/lib/time';
import { cn } from '@/lib/cn';
import { SUBNET_NETUID } from '@/config/constants';

/**
 * Persistent global header. Subscribes to the same leaderboard / health queries the
 * pages use — React Query dedupes by key, so this adds no extra network traffic.
 */
export function TopBar() {
  const { isFetching, dataUpdatedAt, refetch } = useLeaderboard();
  const { status } = useConnectionStatus();

  const online = status.state === 'reachable';
  const checking = status.state === 'checking';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-800 bg-[#080d16] px-7">
      <div className="flex items-center gap-6">
        <h2 className="text-xl font-bold text-blue-400">SUBNET {SUBNET_NETUID}</h2>
        <span className="h-6 w-px bg-slate-700" />
        <p className="text-slate-400">Miner Console</p>
      </div>

      <div className="flex items-center gap-5">
        <div
          className={cn(
            'flex items-center gap-2 text-sm font-medium',
            online ? 'text-emerald-400' : checking ? 'text-amber-400' : 'text-red-400',
          )}
        >
          <span
            className={cn(
              'h-2.5 w-2.5 rounded-full',
              online ? 'bg-emerald-400' : checking ? 'bg-amber-400 animate-pulse' : 'bg-red-400',
            )}
          />
          {online ? 'API Online' : checking ? 'Checking' : 'API Offline'}
        </div>

        <div className="h-6 w-px bg-slate-800" />

        <p className="text-sm text-slate-400">
          Last Sync{' '}
          <span className="num ml-3 text-white">
            {dataUpdatedAt ? fmtRelative(dataUpdatedAt / 1000) : '—'}
          </span>
        </p>

        <button
          type="button"
          onClick={() => refetch()}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800"
        >
          <RefreshCcw size={15} className={cn(isFetching && 'animate-spin')} />
          Refresh
        </button>

        <Sun className="text-slate-400" size={20} />
        <CircleUserRound className="text-slate-400" size={28} />
      </div>
    </header>
  );
}
