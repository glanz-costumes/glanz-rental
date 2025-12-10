/**
 * Tests for lib/hooks/use-realtime-subscription.tsx
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useRealtimeSubscription } from "@/lib/hooks/use-realtime-subscription";
import { createClient } from "@/lib/supabase/client";
import { useQueryClient } from "@tanstack/react-query";

// Mock dependencies
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useQueryClient: vi.fn(),
}));

describe("useRealtimeSubscription", () => {
  let mockSupabase: any;
  let mockChannel: any;
  let mockQueryClient: any;

  beforeEach(() => {
    mockChannel = {
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    };

    mockSupabase = {
      channel: vi.fn().mockReturnValue(mockChannel),
      removeChannel: vi.fn(),
    };

    mockQueryClient = {
      invalidateQueries: vi.fn(),
    };

    (createClient as any).mockReturnValue(mockSupabase);
    (useQueryClient as any).mockReturnValue(mockQueryClient);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("should not subscribe when table is null", () => {
    renderHook(() => useRealtimeSubscription(null));

    expect(mockSupabase.channel).not.toHaveBeenCalled();
  });

  it("should not subscribe for customers table", () => {
    renderHook(() => useRealtimeSubscription("customers"));

    expect(mockSupabase.channel).not.toHaveBeenCalled();
  });

  it("should subscribe to orders table", () => {
    renderHook(() => useRealtimeSubscription("orders", "branch-1"));

    expect(mockSupabase.channel).toHaveBeenCalledWith("orders:branch-1", expect.any(Object));
    expect(mockChannel.on).toHaveBeenCalledWith(
      "postgres_changes",
      expect.objectContaining({
        table: "orders",
      }),
      expect.any(Function)
    );
    expect(mockChannel.subscribe).toHaveBeenCalled();
  });

  it("should subscribe to order_items table", () => {
    renderHook(() => useRealtimeSubscription("order_items", "branch-1"));

    expect(mockSupabase.channel).toHaveBeenCalledWith("order_items:branch-1", expect.any(Object));
    expect(mockChannel.on).toHaveBeenCalledWith(
      "postgres_changes",
      expect.objectContaining({
        table: "order_items",
      }),
      expect.any(Function)
    );
  });

  it("should use global channel when branchId is not provided", () => {
    renderHook(() => useRealtimeSubscription("orders"));

    expect(mockSupabase.channel).toHaveBeenCalledWith("orders:global", expect.any(Object));
  });

  it("should cleanup channel on unmount", () => {
    const { unmount } = renderHook(() => useRealtimeSubscription("orders", "branch-1"));

    unmount();

    expect(mockSupabase.removeChannel).toHaveBeenCalled();
  });

  it("should handle channel errors gracefully", () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    
    mockSupabase.channel.mockImplementation(() => {
      throw new Error("Channel creation failed");
    });

    expect(() => {
      renderHook(() => useRealtimeSubscription("orders", "branch-1"));
    }).not.toThrow();

    consoleErrorSpy.mockRestore();
  });

  it("should invalidate queries on order changes", () => {
    renderHook(() => useRealtimeSubscription("orders", "branch-1"));

    // Get the callback passed to channel.on
    const onChangeCallback = mockChannel.on.mock.calls.find(
      (call: any[]) => call[0] === "postgres_changes" && call[1].table === "orders"
    )?.[2];

    expect(onChangeCallback).toBeDefined();

    // Simulate change event
    if (onChangeCallback) {
      // Use fake timers for debounce
      vi.useFakeTimers();
      onChangeCallback({});
      vi.advanceTimersByTime(300);
      vi.useRealTimers();

      // Should invalidate queries after debounce
      expect(mockQueryClient.invalidateQueries).toHaveBeenCalled();
    }
  });
});

