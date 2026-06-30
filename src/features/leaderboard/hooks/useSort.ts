import { useMemo, useState } from 'react';

export type SortDir = 'asc' | 'desc';

/** A sortable column descriptor. `accessor` returns the numeric sort value. */
export interface SortColumn<T> {
  id: string;
  accessor: (r: T) => number | null;
  defaultDir?: SortDir;
}

export interface SortState {
  key: string;
  dir: SortDir;
}

/**
 * Generic client-side sort. Columns are described by id + numeric accessor, so
 * sortability is driven by a column list rather than a fixed key union. Nulls
 * always sort last; ties break by uid for a stable order.
 */
export function useSort<T extends { uid: number }>(
  rows: T[],
  columns: SortColumn<T>[],
  initialId: string,
) {
  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns]);

  const [sort, setSort] = useState<SortState>(() => ({
    key: initialId,
    dir: byId.get(initialId)?.defaultDir ?? 'asc',
  }));

  const toggle = (id: string) =>
    setSort((prev) =>
      prev.key === id
        ? { key: id, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key: id, dir: byId.get(id)?.defaultDir ?? 'asc' },
    );

  const sorted = useMemo(() => {
    const accessor = byId.get(sort.key)?.accessor;
    if (!accessor) return rows;
    const factor = sort.dir === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      if (av === null && bv === null) return a.uid - b.uid;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av === bv) return a.uid - b.uid;
      return (av - bv) * factor;
    });
  }, [rows, sort, byId]);

  const dirFor = (id: string): SortDir | null => (sort.key === id ? sort.dir : null);

  return { sort, sorted, toggle, dirFor };
}
