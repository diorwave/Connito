import { useEffect, useMemo, useState } from 'react';

export interface Pagination<T> {
  page: number; // 1-based, clamped to [1, totalPages]
  setPage: (p: number) => void;
  pageItems: T[];
  total: number;
  totalPages: number;
  pageSize: number;
  start: number; // 1-based index of first item on the page (0 when empty)
  end: number; // 1-based index of last item on the page
}

/**
 * Client-side pagination over an in-memory list. Clamps the page when the list
 * shrinks (e.g. after filtering) so the view never lands on an empty page.
 */
export function usePagination<T>(items: T[], pageSize: number): Pagination<T> {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);

  // Keep state in sync if the clamped page differs (list grew/shrank).
  useEffect(() => {
    if (page !== current) setPage(current);
  }, [page, current]);

  const pageItems = useMemo(
    () => items.slice((current - 1) * pageSize, (current - 1) * pageSize + pageSize),
    [items, current, pageSize],
  );

  return {
    page: current,
    setPage,
    pageItems,
    total,
    totalPages,
    pageSize,
    start: total === 0 ? 0 : (current - 1) * pageSize + 1,
    end: (current - 1) * pageSize + pageItems.length,
  };
}
