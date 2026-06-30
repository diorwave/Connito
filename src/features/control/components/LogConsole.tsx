import { useEffect, useRef, useState } from 'react';
import { TerminalSquare } from 'lucide-react';
import { useControlLogs } from '../api';
import { cn } from '@/lib/cn';
import type { ControlLogLine } from '@/api/types/control';

function levelColor(level: string): string {
  switch (level) {
    case 'WARNING':
      return 'text-amber-400';
    case 'ERROR':
    case 'CRITICAL':
      return 'text-red-400';
    case 'DEBUG':
      return 'text-slate-500';
    default:
      return 'text-emerald-400';
  }
}

function fmtClock(ts: number): string {
  const d = new Date(ts * 1000);
  return d.toLocaleTimeString([], { hour12: false });
}

/** A live, terminal-styled console of backend SSH/control activity (GET /control/logs). */
export function LogConsole({ enabled = true }: { enabled?: boolean }) {
  const { data, isLoading, isError } = useControlLogs(enabled);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const lines: ControlLogLine[] = data?.lines ?? [];

  // Auto-scroll to the newest line unless the user scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && autoScroll) el.scrollTop = el.scrollHeight;
  }, [lines, autoScroll]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
    setAutoScroll(atBottom);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#06090f]">
      {/* Title bar */}
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/60 px-4 py-2">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span className="flex gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
          </span>
          <TerminalSquare size={14} className="ml-1 text-slate-400" />
          <span className="font-medium">SSH console</span>
        </div>
        <span className="num text-2xs text-slate-500">
          {isError ? 'disconnected' : `${lines.length} lines · live`}
        </span>
      </div>

      {/* Output */}
      <div
        ref={scrollRef}
        onScroll={onScroll}
        className="num h-72 overflow-y-auto px-3 py-2 text-2xs leading-relaxed"
      >
        {isLoading ? (
          <p className="text-slate-500">connecting…</p>
        ) : lines.length === 0 ? (
          <p className="text-slate-600">
            No activity yet. Connect a server or run an action — SSH attempts stream here.
          </p>
        ) : (
          lines.map((l) => (
            <div key={l.seq} className="flex gap-2 whitespace-pre-wrap break-all">
              <span className="shrink-0 text-slate-600">{fmtClock(l.ts)}</span>
              <span className={cn('shrink-0 font-bold', levelColor(l.level))}>
                {l.level === 'WARNING' ? 'WARN' : l.level === 'INFO' ? 'INFO' : l.level}
              </span>
              <span className="shrink-0 text-sky-400">{l.name}</span>
              <span className="text-slate-300">{l.message}</span>
            </div>
          ))
        )}
      </div>

      {!autoScroll && (
        <button
          type="button"
          onClick={() => setAutoScroll(true)}
          className="w-full border-t border-slate-800 bg-slate-900/60 py-1 text-2xs text-sky-400 hover:text-sky-300"
        >
          ↓ Jump to latest
        </button>
      )}
    </div>
  );
}
