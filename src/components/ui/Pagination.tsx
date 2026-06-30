import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

/** Windowed list of page numbers with ellipses, e.g. 1 … 4 5 [6] 7 8 … 20. */
function pageWindow(page: number, totalPages: number): (number | '…')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const out: (number | '…')[] = [1];
  const lo = Math.max(2, page - 1);
  const hi = Math.min(totalPages - 1, page + 1);
  if (lo > 2) out.push('…');
  for (let i = lo; i <= hi; i++) out.push(i);
  if (hi < totalPages - 1) out.push('…');
  out.push(totalPages);
  return out;
}

/** Footer pagination bar: "Showing a–b of n" + page controls. Hides controls for 1 page. */
export function Pagination({
  page,
  totalPages,
  total,
  start,
  end,
  onPage,
  noun = 'rows',
  className,
}: {
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
  onPage: (p: number) => void;
  noun?: string;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-5 py-3 text-sm text-slate-500', className)}>
      <span className="num">
        {total === 0 ? `No ${noun}` : `Showing ${start}–${end} of ${total} ${noun}`}
      </span>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <PageBtn disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            <ChevronLeft size={16} />
          </PageBtn>
          {pageWindow(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="px-1 text-slate-600">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPage(p)}
                className={cn(
                  'num min-w-[28px] rounded-md px-2 py-1 text-xs transition-colors',
                  p === page
                    ? 'bg-indigo-600 font-semibold text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200',
                )}
              >
                {p}
              </button>
            ),
          )}
          <PageBtn disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
            <ChevronRight size={16} />
          </PageBtn>
        </div>
      )}
    </div>
  );
}

function PageBtn({
  children,
  disabled,
  onClick,
  ...rest
}: {
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:opacity-30 disabled:hover:bg-transparent"
      {...rest}
    >
      {children}
    </button>
  );
}
