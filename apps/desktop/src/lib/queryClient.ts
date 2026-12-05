import { QueryClient } from "@tanstack/react-query";

/**
 * Query defaults for a desktop app: local SQLite answers are fast, so stale
 * data is cheap to refetch, but nothing should be retried aggressively while
 * offline.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
