"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  // ⚡ ULTRA-FAST: Optimized query client for <10ms navigation
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // ⚡ Aggressive caching for instant navigation
            staleTime: 300000, // 5 minutes - longer cache for better performance
            gcTime: 1800000, // 30 minutes - keep in cache much longer
            refetchOnWindowFocus: false, // Prevent unnecessary refetches
            refetchOnMount: false, // ⚡ Use cached data instantly
            refetchOnReconnect: true, // Refresh after reconnection
            retry: 1, // Retry once on failure
            retryDelay: 300, // ⚡ Faster retry (300ms)
            networkMode: "online", // Only retry when online
            // ⚡ Structural sharing for better performance
            structuralSharing: true,
            // ⚡ Optimistic UI - show previous data instantly
            placeholderData: (previousData: any) => previousData,
            refetchInterval: false, // Disable interval refetch
          },
          mutations: {
            retry: 1,
            retryDelay: 200, // ⚡ Ultra-fast mutation retry
            networkMode: "online",
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

