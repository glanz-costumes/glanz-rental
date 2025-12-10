/**
 * Tests for lib/utils/logger.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { logger } from "@/lib/utils/logger";

describe("Logger", () => {
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleDebugSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    consoleDebugSpy = vi.spyOn(console, "debug").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("generateRequestId", () => {
    it("should generate a unique request ID", () => {
      const id1 = logger.generateRequestId();
      const id2 = logger.generateRequestId();
      
      expect(id1).toBeDefined();
      expect(id2).toBeDefined();
      expect(id1).not.toBe(id2);
      expect(typeof id1).toBe("string");
    });
  });

  describe("debug", () => {
    it("should log debug messages in development", () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "development";
      
      logger.debug("Debug message", { key: "value" });
      
      expect(consoleDebugSpy).toHaveBeenCalled();
      
      process.env.NODE_ENV = originalEnv;
    });

    it("should not log debug messages in production", () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      
      logger.debug("Debug message", { key: "value" });
      
      expect(consoleDebugSpy).not.toHaveBeenCalled();
      
      process.env.NODE_ENV = originalEnv;
    });
  });

  describe("info", () => {
    it("should log info messages", () => {
      logger.info("Info message", { key: "value" });
      
      expect(consoleLogSpy).toHaveBeenCalled();
    });

    it("should include context in log", () => {
      logger.info("Info message", { userId: "123", operation: "test" });
      
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining("INFO"),
        "Info message",
        expect.objectContaining({ userId: "123", operation: "test" })
      );
    });
  });

  describe("warn", () => {
    it("should log warning messages", () => {
      logger.warn("Warning message", { key: "value" });
      
      expect(consoleWarnSpy).toHaveBeenCalled();
    });
  });

  describe("error", () => {
    it("should log error messages with Error object", () => {
      const error = new Error("Test error");
      logger.error("Error message", error, { key: "value" });
      
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("should log error messages with unknown error", () => {
      logger.error("Error message", { code: "ERROR_CODE" }, { key: "value" });
      
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("should handle error as first parameter", () => {
      const error = new Error("Test error");
      logger.error(error);
      
      expect(consoleErrorSpy).toHaveBeenCalled();
    });
  });

  describe("logRequest", () => {
    it("should log API request", () => {
      logger.logRequest("GET", "/api/test", "req-123", { operation: "test" });
      
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining("INFO"),
        "GET /api/test",
        expect.objectContaining({ requestId: "req-123", operation: "test", type: "request" })
      );
    });
  });

  describe("logResponse", () => {
    it("should log API response", () => {
      logger.logResponse("GET", "/api/test", 200, "req-123", 50, { operation: "test" });
      
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining("INFO"),
        "GET /api/test 200",
        expect.objectContaining({ 
          requestId: "req-123", 
          statusCode: 200,
          duration: 50,
          operation: "test",
          type: "response"
        })
      );
    });
  });

  describe("logDatabase", () => {
    it("should log database operation", () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "development";
      
      logger.logDatabase("select", "users", "req-123", { userId: "123" });
      
      expect(consoleDebugSpy).toHaveBeenCalledWith(
        expect.stringContaining("DEBUG"),
        "DB select users",
        expect.objectContaining({ 
          requestId: "req-123",
          operation: "select",
          table: "users",
          userId: "123",
          type: "database"
        })
      );
      
      process.env.NODE_ENV = originalEnv;
    });
  });
});

