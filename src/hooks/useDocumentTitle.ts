import { useEffect } from 'react';

/**
 * Genuinely-shared hook: set the document title for the current page and restore
 * the previous one on unmount. Polling cadence is handled by TanStack Query's
 * refetchInterval, so no custom useInterval/usePolling hook is needed.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
}
