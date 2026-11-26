import { QueryClient } from '@tanstack/react-query';

/**
 * Centralized TanStack Query Client for AutoDesk
 * Configured with sensible staleTime and gcTime for optimal API caching and responsiveness
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000, // 1 minute fresh data window before background refetch
      gcTime: 5 * 60 * 1000, // 5 minutes cache retention
      retry: 1, // Only retry once on failure
      refetchOnWindowFocus: false, // Prevent distracting refetches on tab switch
    },
    mutations: {
      retry: 0,
    },
  },
});
