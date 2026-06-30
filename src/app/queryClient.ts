import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';

/**
 * Shared TanStack Query configuration. Per-query polling cadence is set on the
 * individual hooks (refetchInterval) so each feature owns its freshness needs.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Live dashboard: always treat polled data as stale so any focus/mount
      // refetches immediately, keep polling even when the tab is backgrounded,
      // and refetch the instant the window regains focus. This makes rankings
      // track the API in real time rather than freezing on an unfocused tab.
      staleTime: 0,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      refetchIntervalInBackground: true,
      retry: (failureCount, error) => {
        // Don't hammer the API on client errors (4xx); do retry transient faults.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});
