/**
 * Tests for lib/hooks/use-debounce.ts
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useDebounce } from "@/lib/hooks/use-debounce";

describe("useDebounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should return initial value immediately", () => {
    const { result } = renderHook(() => useDebounce("initial", 300));
    expect(result.current).toBe("initial");
  });

  it("should debounce value changes", async () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      {
        initialProps: { value: "initial", delay: 300 },
      }
    );

    expect(result.current).toBe("initial");

    // Change value
    act(() => {
      rerender({ value: "updated", delay: 300 });
    });
    
    // Value should not change immediately
    expect(result.current).toBe("initial");

    // Fast-forward past debounce delay
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current).toBe("updated");
  });

  it("should cancel previous debounce on rapid changes", async () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      {
        initialProps: { value: "value1", delay: 300 },
      }
    );

    // Rapid changes
    act(() => {
      rerender({ value: "value2", delay: 300 });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    
    act(() => {
      rerender({ value: "value3", delay: 300 });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
    });
    
    act(() => {
      rerender({ value: "value4", delay: 300 });
    });
    
    // Should still be initial value
    expect(result.current).toBe("value1");

    // Fast-forward past debounce delay
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    // Should only have the last value
    expect(result.current).toBe("value4");
  });

  it("should use custom delay", async () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      {
        initialProps: { value: "initial", delay: 500 },
      }
    );

    act(() => {
      rerender({ value: "updated", delay: 500 });
    });

    // Should not update after 300ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(result.current).toBe("initial");

    // Should update after 500ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });

    expect(result.current).toBe("updated");
  });

  it("should handle number values", async () => {
    const { result, rerender } = renderHook(
      ({ value, delay }) => useDebounce(value, delay),
      {
        initialProps: { value: 0, delay: 300 },
      }
    );

    act(() => {
      rerender({ value: 100, delay: 300 });
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });

    expect(result.current).toBe(100);
  });
});

