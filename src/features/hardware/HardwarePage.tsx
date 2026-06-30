import { useMemo, useState } from 'react';
import { Search, Plus } from 'lucide-react';
import { useAuth } from '@/features/auth/context';
import { LoginView } from '@/features/auth/LoginView';
import { useHardware, useRemoveMiner } from './api';
import { HardwareSummary } from './components/HardwareSummary';
import { HardwareTable } from './components/HardwareTable';
import { AddMinerDialog } from './components/AddMinerDialog';
import { Panel } from '@/components/ui/Panel';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/feedback/ErrorState';
import { fmtInt } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

type StatusFilter = 'all' | 'online' | 'offline';

export function HardwarePage() {
  useDocumentTitle('Hardware · Connito SN102');
  const { status } = useAuth();
  const authed = status === 'authenticated';

  const hw = useHardware(authed);
  const remove = useRemoveMiner();
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [showAdd, setShowAdd] = useState(false);

  const items = hw.data?.items ?? [];
  const filtered = useMemo(() => {
    let out = items;
    if (statusFilter !== 'all') out = out.filter((i) => i.metrics.status === statusFilter);
    const q = filter.trim().toLowerCase();
    if (q) {
      out = out.filter(
        (i) =>
          i.label.toLowerCase().includes(q) ||
          i.host.toLowerCase().includes(q) ||
          (i.model?.toLowerCase().includes(q) ?? false),
      );
    }
    return out;
  }, [items, filter, statusFilter]);

  if (status === 'loading') {
    return (
      <div className="px-7 py-5">
        <Skeleton className="mx-auto h-64 max-w-xl rounded-2xl" />
      </div>
    );
  }
  if (!authed) return <LoginView />;

  return (
    <div className="space-y-5 px-7 py-5">
      <div className="leading-tight">
        <h1 className="text-xl font-bold text-slate-100">Hardware</h1>
        <p className="text-sm text-slate-500">Monitor and manage your miner servers</p>
      </div>

      {hw.isError ? (
        <ErrorState error={hw.error} onRetry={() => hw.refetch()} title="Failed to load hardware" />
      ) : hw.isLoading || !hw.data ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <HardwareSummary summary={hw.data.summary} />
      )}

      <Panel
        title={
          <span className="flex items-center gap-3">
            Hardware List
            <span className="rounded-md bg-slate-800 px-2 py-1 text-2xs font-normal text-slate-300">
              {hw.data ? `${fmtInt(items.length)} servers` : '—'}
            </span>
          </span>
        }
        actions={
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm text-slate-400">
              <Search size={16} />
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Search miner…"
                className="w-44 bg-transparent text-slate-200 outline-none placeholder:text-slate-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="rounded-lg border border-slate-700 bg-slate-950/40 px-3 py-2 text-sm text-slate-300 outline-none"
            >
              <option value="all">All Status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
            </select>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className={cn(
                'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium',
                'bg-indigo-600 text-white transition-colors hover:bg-indigo-500',
              )}
            >
              <Plus size={16} /> Add Miner
            </button>
          </div>
        }
        bodyClassName="p-0"
      >
        {hw.isLoading || !hw.data ? (
          <Skeleton className="m-4 h-64" />
        ) : (
          <>
            <HardwareTable
              items={filtered}
              onRemove={(id) => remove.mutate(id)}
              removingId={remove.isPending ? (remove.variables ?? null) : null}
            />
            <p className="px-5 py-4 text-sm text-slate-500">
              Showing {fmtInt(filtered.length)} of {fmtInt(items.length)} servers
            </p>
          </>
        )}
      </Panel>

      {showAdd && <AddMinerDialog onClose={() => setShowAdd(false)} />}
    </div>
  );
}
