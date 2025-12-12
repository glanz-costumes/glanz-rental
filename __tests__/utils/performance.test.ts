/**
 * Tests for lib/utils/performance.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  measurePerformance,
  measurePerformanceSync,
  debounce,
  throttle,
  isPerformanceAPIAvailable,
  getNavigationTiming,
  logPerformanceMetrics,
} from "@/lib/utils/performance";

// Mock logger
vi.mock("@/lib/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}));

describe("measurePerformance", () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should measure async function execution time", async () => {
    const fn = async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
      return "result";
    };
    
    const { result, time } = await measurePerformance(fn);
    
    expect(result).toBe("result");
    expect(time).toBeGreaterThan(0);
  });

  it("should log performance in development", async () => {
    const { logger } = await import("@/lib/utils/logger");
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    
    const fn = async () => "result";
    await measurePerformance(fn, "test-operation");
    
    expect(logger.debug).toHaveBeenCalled();
    
    process.env.NODE_ENV = originalEnv;
  });

  it("should warn for slow operations", async () => {
    const { logger } = await import("@/lib/utils/logger");
    
    const fn = async () => {
      await new Promise(resolve => setTimeout(resolve, 60));
      return "result";
    };
    
    await measurePerformance(fn, "slow-operation");
    
    expect(logger.warn).toHaveBeenCalled();
  });
});

describe("measurePerformanceSync", () => {
  it("should measure sync function execution time", () => {
    const fn = () => "result";
    const { result, time } = measurePerformanceSync(fn);
    
    expect(result).toBe("result");
    expect(time).toBeGreaterThanOrEqual(0);
  });
});

describe("debounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should debounce function calls", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 100);
    
    debounced();
    debounced();
    debounced();
    
    expect(fn).not.toHaveBeenCalled();
    
    vi.advanceTimersByTime(100);
    
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("throttle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("should throttle function calls", () => {
    const fn = vi.fn();
    const throttled = throttle(fn, 100);
    
    throttled();
    throttled();
    throttled();
    
    expect(fn).toHaveBeenCalledTimes(1);
    
    vi.advanceTimersByTime(100);
    throttled();
    
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

describe("isPerformanceAPIAvailable", () => {
  it("should return false in node environment", () => {
    expect(isPerformanceAPIAvailable()).toBe(false);
  });
});

describe("getNavigationTiming", () => {
  it("should return null in node environment", () => {
    expect(getNavigationTiming()).toBeNull();
  });
});

describe("logPerformanceMetrics", () => {
  let consoleTableSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleTableSpy = vi.spyOn(console, "table").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should not log in node environment", () => {
    logPerformanceMetrics();
    expect(consoleTableSpy).not.toHaveBeenCalled();
  });
});

