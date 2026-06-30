import { Trash2, Server } from 'lucide-react';
import { Table, THead, TBody, Th, Td } from '@/components/ui/Table';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Pagination } from '@/components/ui/Pagination';
import { usePagination } from '@/hooks/usePagination';
import { cn } from '@/lib/cn';
import { fmtUptime, fmtOrDash } from '../format';
import type { HardwareItem } from '@/api/types/hardware';

const PAGE_SIZE = 10;

/** Color a temperature reading (green→amber→red) like the design's bars. */
function tempTone(c: number | null): { text: string; bar: string; pct: number } {
  if (c == null) return { text: 'text-slate-500', bar: 'bg-slate-700', pct: 0 };
  const pct = Math.max(8, Math.min(100, (c / 90) * 100));
  if (c >= 80) return { text: 'text-red-400', bar: 'bg-red-500', pct };
  if (c >= 70) return { text: 'text-amber-400', bar: 'bg-amber-500', pct };
  return { text: 'text-emerald-400', bar: 'bg-emerald-500', pct };
}

export function HardwareTable({
  items,
  onRemove,
  removingId,
}: {
  items: HardwareItem[];
  onRemove: (id: string) => void;
  removingId: string | null;
}) {
  const pager = usePagination(items, PAGE_SIZE);

  if (items.length === 0) {
    return (
      <EmptyState
        title="No hardware registered"
        hint="Connect a VPS on the Control page, or use “Add Miner” — connected servers auto-register here."
      />
    );
  }

  return (
    <>
    <Table>
      <THead>
        <tr>
          <Th>Miner ID</Th>
          <Th>Model</Th>
          <Th>Hashrate</Th>
          <Th>Power</Th>
          <Th>Efficiency</Th>
          <Th>Temperature</Th>
          <Th>Status</Th>
          <Th>Uptime</Th>
          <Th align="right">Actions</Th>
        </tr>
      </THead>
      <TBody>
        {pager.pageItems.map((it) => {
          const m = it.metrics;
          const t = tempTone(m.temperature_c);
          return (
            <tr key={it.id} className="border-b border-border/50 transition-colors hover:bg-bg-hover">
              {/* Miner ID + host */}
              <Td className="whitespace-nowrap">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      m.online ? 'bg-emerald-400' : 'bg-red-500',
                    )}
                  />
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400">
                    <Server size={16} />
                  </span>
                  <div className="leading-tight">
                    <p className="font-medium text-slate-100">{it.label}</p>
                    <p className="num text-2xs text-slate-500">
                      {it.user}@{it.host}:{it.port}
                    </p>
                  </div>
                </div>
              </Td>

              {/* Model + real cpu/ram/gpu sub-line */}
              <Td className="whitespace-nowrap">
                <p className="text-slate-200">
                  {it.model ?? (m.gpu_count ? `${m.gpu_count}× GPU` : 'Generic VPS')}
                </p>
                <p className="num text-2xs text-slate-500">
                  {m.cpu_pct != null ? `cpu ${m.cpu_pct.toFixed(0)}%` : 'cpu —'}
                  {' · '}
                  {m.mem_pct != null ? `ram ${m.mem_pct.toFixed(0)}%` : 'ram —'}
                  {m.gpu_mem_pct != null && ` · vram ${m.gpu_mem_pct.toFixed(0)}%`}
                </p>
              </Td>

              {/* Work-rate proxy: GPU compute load (no ASIC hashrate on a training VPS) */}
              <Td
                className={cn('num', m.gpu_util_pct != null ? 'text-slate-200' : 'text-slate-500')}
                title="GPU compute load (utilization %). A training miner has no ASIC hashrate."
              >
                {fmtOrDash(m.gpu_util_pct, ' %')}
              </Td>
              {/* Real GPU power draw (nvidia-smi) when present */}
              <Td className={cn('num', m.power_w != null ? 'text-slate-200' : 'text-slate-500')}
                title={m.power_w != null ? 'GPU power draw (nvidia-smi)' : 'No GPU power reported'}>
                {fmtOrDash(m.power_w, ' W')}
              </Td>
              {/* Efficiency: GPU utilization per watt (real), since J/TH is N/A here */}
              <Td
                className={cn('num', m.efficiency_util_per_w != null ? 'text-slate-200' : 'text-slate-500')}
                title="Compute efficiency: GPU utilization per watt (%/W) — higher is better"
              >
                {fmtOrDash(m.efficiency_util_per_w, ' %/W', 3)}
              </Td>

              {/* Temperature (real) */}
              <Td className="whitespace-nowrap">
                <p className={cn('num', t.text)}>{fmtOrDash(m.temperature_c, ' °C')}</p>
                <div className="mt-1.5 h-1 w-24 overflow-hidden rounded-full bg-slate-800">
                  <div className={cn('h-full rounded-full', t.bar)} style={{ width: `${t.pct}%` }} />
                </div>
              </Td>

              {/* Status */}
              <Td className="whitespace-nowrap">
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-1 text-2xs font-semibold',
                    m.online
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-red-500/15 text-red-400',
                  )}
                  title={m.error ?? undefined}
                >
                  {m.online ? 'Online' : 'Offline'}
                </span>
              </Td>

              {/* Uptime (real) */}
              <Td className="num whitespace-nowrap text-slate-300">{fmtUptime(m.uptime_seconds)}</Td>

              {/* Actions */}
              <Td align="right" className="whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onRemove(it.id)}
                  disabled={removingId === it.id}
                  title="Remove this server"
                  className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                >
                  <Trash2 size={16} />
                </button>
              </Td>
            </tr>
          );
        })}
      </TBody>
    </Table>
    <Pagination
      page={pager.page}
      totalPages={pager.totalPages}
      total={pager.total}
      start={pager.start}
      end={pager.end}
      onPage={pager.setPage}
      noun="servers"
    />
    </>
  );
}
