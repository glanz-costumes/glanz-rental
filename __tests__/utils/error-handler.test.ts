/**
 * Tests for lib/utils/error-handler.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  AppError,
  ERROR_CODES,
  handleApiError,
  createValidationError,
  createNotFoundError,
  logError,
} from "@/lib/utils/error-handler";

describe("AppError", () => {
  it("should create error with message and code", () => {
    const error = new AppError("Test error", ERROR_CODES.VALIDATION_ERROR, 400);
    
    expect(error.message).toBe("Test error");
    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.statusCode).toBe(400);
    expect(error.name).toBe("AppError");
  });

  it("should include context", () => {
    const error = new AppError("Test error", ERROR_CODES.VALIDATION_ERROR, 400, {
      field: "email",
    });
    
    expect(error.context).toEqual({ field: "email" });
  });

  it("should default statusCode to 400", () => {
    const error = new AppError("Test error", ERROR_CODES.VALIDATION_ERROR);
    expect(error.statusCode).toBe(400);
  });
});

describe("ERROR_CODES", () => {
  it("should have all required error codes", () => {
    expect(ERROR_CODES.VALIDATION_ERROR).toBe("VALIDATION_ERROR");
    expect(ERROR_CODES.NOT_FOUND).toBe("NOT_FOUND");
    expect(ERROR_CODES.UNAUTHORIZED).toBe("UNAUTHORIZED");
    expect(ERROR_CODES.FORBIDDEN).toBe("FORBIDDEN");
    expect(ERROR_CODES.NETWORK_ERROR).toBe("NETWORK_ERROR");
    expect(ERROR_CODES.SERVER_ERROR).toBe("SERVER_ERROR");
    expect(ERROR_CODES.UNKNOWN_ERROR).toBe("UNKNOWN_ERROR");
  });
});

describe("handleApiError", () => {
  it("should handle AppError instances", () => {
    const error = new AppError("Custom error", ERROR_CODES.VALIDATION_ERROR, 400);
    const message = handleApiError(error);
    
    expect(message).toBe("Custom error");
  });

  it("should handle Supabase duplicate key error", () => {
    const error = { code: "23505", message: "Duplicate key" };
    const message = handleApiError(error);
    
    expect(message).toBe("This record already exists. Please use a different value.");
  });

  it("should handle Supabase foreign key error", () => {
    const error = { code: "23503", message: "Foreign key violation" };
    const message = handleApiError(error);
    
    expect(message).toBe("Cannot perform this action. Related data exists.");
  });

  it("should handle Supabase not found error", () => {
    const error = { code: "PGRST116", message: "Not found" };
    const message = handleApiError(error);
    
    expect(message).toBe("The requested resource was not found.");
  });

  it("should handle Supabase 404 status", () => {
    const error = { status: 404, message: "Not found" };
    const message = handleApiError(error);
    
    expect(message).toBe("The requested resource was not found.");
  });

  it("should handle standard Error instances", () => {
    const error = new Error("Standard error");
    const message = handleApiError(error);
    
    expect(message).toBe("Standard error");
  });

  it("should handle network errors", () => {
    const error = { name: "NetworkError" };
    const message = handleApiError(error);
    
    expect(message).toBe("Network error. Please check your connection and try again.");
  });

  it("should handle TypeError as network error", () => {
    const error = { name: "TypeError" };
    const message = handleApiError(error);
    
    expect(message).toBe("Network error. Please check your connection and try again.");
  });

  it("should return generic message for unknown errors", () => {
    const message = handleApiError({});
    
    expect(message).toBe("An unexpected error occurred. Please try again.");
  });

  it("should use error message from Supabase error object", () => {
    const error = { message: "Custom Supabase error" };
    const message = handleApiError(error);
    
    expect(message).toBe("Custom Supabase error");
  });
});

describe("createValidationError", () => {
  it("should create validation error", () => {
    const error = createValidationError("Invalid input", "email");
    
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe("Invalid input");
    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.statusCode).toBe(400);
    expect(error.context?.field).toBe("email");
  });

  it("should create validation error without field", () => {
    const error = createValidationError("Invalid input");
    
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe("Invalid input");
    expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(error.statusCode).toBe(400);
    // Context may be undefined or empty object
    expect(error.context).toBeDefined();
  });
});

describe("createNotFoundError", () => {
  it("should create not found error", () => {
    const error = createNotFoundError("Branch");
    
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe("Branch not found");
    expect(error.code).toBe(ERROR_CODES.NOT_FOUND);
    expect(error.statusCode).toBe(404);
  });
});

describe("logError", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should log error in development", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";
    
    logError(new Error("Test error"), { context: "test" });
    
    expect(consoleErrorSpy).toHaveBeenCalled();
    
    process.env.NODE_ENV = originalEnv;
  });

  it("should not log in production", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    
    logError(new Error("Test error"), { context: "test" });
    
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    
    process.env.NODE_ENV = originalEnv;
  });
});

