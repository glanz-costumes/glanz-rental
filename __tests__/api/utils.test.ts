/**
 * Tests for lib/api/utils.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  getSupabaseAdmin,
  getRequestId,
  createErrorResponse,
  createSuccessResponse,
  parseJsonBody,
} from "@/lib/api/utils";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";

describe("getSupabaseAdmin", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  });

  it("should create Supabase admin client", () => {
    const client = getSupabaseAdmin();
    expect(client).toBeDefined();
  });

  it("should throw error when URL is missing", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    
    expect(() => getSupabaseAdmin()).toThrow(AppError);
  });

  it("should throw error when service role key is missing", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    
    expect(() => getSupabaseAdmin()).toThrow(AppError);
  });
});

describe("getRequestId", () => {
  it("should return request ID from header", () => {
    const request = new NextRequest("http://localhost/api/test", {
      headers: { "x-request-id": "test-id-123" },
    });
    
    expect(getRequestId(request)).toBe("test-id-123");
  });

  it("should return correlation ID if request ID not found", () => {
    const request = new NextRequest("http://localhost/api/test", {
      headers: { "x-correlation-id": "corr-id-456" },
    });
    
    expect(getRequestId(request)).toBe("corr-id-456");
  });

  it("should generate new ID if headers not present", () => {
    const request = new NextRequest("http://localhost/api/test");
    
    const id = getRequestId(request);
    expect(id).toBeDefined();
    expect(typeof id).toBe("string");
  });
});

describe("createErrorResponse", () => {
  it("should create error response for AppError", () => {
    const error = new AppError("Test error", ERROR_CODES.VALIDATION_ERROR, 400);
    const response = createErrorResponse(error, "req-123");
    
    expect(response.status).toBe(400);
  });

  it("should create error response for Error", () => {
    const error = new Error("Test error");
    const response = createErrorResponse(error, "req-123");
    
    expect(response.status).toBe(500);
  });

  it("should create error response for unknown error", () => {
    const response = createErrorResponse({ code: "UNKNOWN" }, "req-123");
    
    expect(response.status).toBe(500);
  });
});

describe("createSuccessResponse", () => {
  it("should create success response with data", async () => {
    const response = createSuccessResponse({ success: true }, 200, "req-123");
    
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.data).toEqual({ success: true });
    expect(data.requestId).toBe("req-123");
  });

  it("should create success response without request ID", async () => {
    const response = createSuccessResponse({ success: true });
    
    const data = await response.json();
    expect(data.requestId).toBeUndefined();
  });
});

describe("parseJsonBody", () => {
  it("should parse valid JSON body", async () => {
    const request = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ test: "data" }),
    });
    
    const result = await parseJsonBody(request);
    expect(result).toEqual({ test: "data" });
  });

  it("should return null for empty body", async () => {
    const request = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: "",
    });
    
    const result = await parseJsonBody(request);
    expect(result).toBeNull();
  });

  it("should return null for invalid JSON", async () => {
    const request = new NextRequest("http://localhost/api/test", {
      method: "POST",
      body: "invalid json{",
    });
    
    const result = await parseJsonBody(request);
    expect(result).toBeNull();
  });
});

