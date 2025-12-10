/**
 * Tests for lib/utils/security.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  sanitizeInput,
  sanitizePhone,
  sanitizeEmail,
  sanitizeNumber,
  isValidUUID,
  sanitizeUrl,
  checkRateLimit,
  cleanupRateLimit,
} from "@/lib/utils/security";

describe("sanitizeInput", () => {
  it("should remove script tags", () => {
    const input = '<script>alert("xss")</script>Hello';
    const result = sanitizeInput(input);
    expect(result).not.toContain("<script>");
    expect(result).not.toContain("alert");
  });

  it("should remove event handlers", () => {
    const input = '<div onclick="alert(\'xss\')">Click</div>';
    const result = sanitizeInput(input);
    expect(result).not.toContain("onclick");
  });

  it("should encode HTML entities", () => {
    const input = '<div>Hello & "World"</div>';
    const result = sanitizeInput(input);
    expect(result).toContain("&amp;");
    expect(result).toContain("&quot;");
  });

  it("should handle null/undefined", () => {
    expect(sanitizeInput(null)).toBe("");
    expect(sanitizeInput(undefined)).toBe("");
  });
});

describe("sanitizePhone", () => {
  it("should keep digits, +, -, spaces, parentheses", () => {
    const input = "+91 98765-43210 (123)";
    const result = sanitizePhone(input);
    expect(result).toBe("+91 98765-43210 (123)");
  });

  it("should remove invalid characters", () => {
    const input = "+91-98765abc43210";
    const result = sanitizePhone(input);
    expect(result).not.toContain("abc");
  });

  it("should handle null/undefined", () => {
    expect(sanitizePhone(null)).toBe("");
    expect(sanitizePhone(undefined)).toBe("");
  });
});

describe("sanitizeEmail", () => {
  it("should validate and sanitize valid email", () => {
    const input = "  Test@Example.COM  ";
    const result = sanitizeEmail(input);
    expect(result).toBe("test@example.com");
  });

  it("should return empty string for invalid email", () => {
    expect(sanitizeEmail("invalid-email")).toBe("");
    expect(sanitizeEmail("test@")).toBe("");
    expect(sanitizeEmail("@example.com")).toBe("");
  });

  it("should handle null/undefined", () => {
    expect(sanitizeEmail(null)).toBe("");
    expect(sanitizeEmail(undefined)).toBe("");
  });
});

describe("sanitizeNumber", () => {
  it("should return number as-is if valid", () => {
    expect(sanitizeNumber(123)).toBe(123);
    expect(sanitizeNumber(123.45)).toBe(123.45);
  });

  it("should parse string to number", () => {
    expect(sanitizeNumber("123")).toBe(123);
    expect(sanitizeNumber("123.45")).toBe(123.45);
  });

  it("should return 0 for invalid input", () => {
    expect(sanitizeNumber("abc")).toBe(0);
    expect(sanitizeNumber(NaN)).toBe(0);
    expect(sanitizeNumber(Infinity)).toBe(0);
  });

  it("should handle null/undefined", () => {
    expect(sanitizeNumber(null)).toBe(0);
    expect(sanitizeNumber(undefined)).toBe(0);
  });
});

describe("isValidUUID", () => {
  it("should validate correct UUID", () => {
    const uuid = "123e4567-e89b-12d3-a456-426614174000";
    expect(isValidUUID(uuid)).toBe(true);
  });

  it("should reject invalid UUID", () => {
    expect(isValidUUID("not-a-uuid")).toBe(false);
    expect(isValidUUID("123")).toBe(false);
  });

  it("should handle null/undefined", () => {
    expect(isValidUUID(null)).toBe(false);
    expect(isValidUUID(undefined)).toBe(false);
  });
});

describe("sanitizeUrl", () => {
  it("should allow valid http URL", () => {
    const url = "http://example.com";
    expect(sanitizeUrl(url)).toBe("http://example.com/");
  });

  it("should allow valid https URL", () => {
    const url = "https://example.com";
    expect(sanitizeUrl(url)).toBe("https://example.com/");
  });

  it("should reject non-http/https protocols", () => {
    expect(sanitizeUrl("javascript:alert('xss')")).toBe("");
    expect(sanitizeUrl("data:text/html,<script>")).toBe("");
  });

  it("should validate against allowed domains", () => {
    const url = "https://example.com";
    expect(sanitizeUrl(url, ["example.com"])).toBe("https://example.com/");
    expect(sanitizeUrl(url, ["other.com"])).toBe("");
  });

  it("should handle invalid URL", () => {
    expect(sanitizeUrl("not-a-url")).toBe("");
  });

  it("should handle null/undefined", () => {
    expect(sanitizeUrl(null)).toBe("");
    expect(sanitizeUrl(undefined)).toBe("");
  });
});

describe("checkRateLimit", () => {
  it("should allow request within limit", () => {
    const identifier = "test-1";
    expect(checkRateLimit(identifier, 10, 1000)).toBe(true);
  });

  it("should block request exceeding limit", () => {
    const identifier = "test-2";
    // Make requests up to limit
    for (let i = 0; i < 5; i++) {
      checkRateLimit(identifier, 5, 1000);
    }
    // Next request should be blocked
    expect(checkRateLimit(identifier, 5, 1000)).toBe(false);
  });

  it("should reset after window expires", async () => {
    const identifier = "test-3";
    // Make requests up to limit
    for (let i = 0; i < 5; i++) {
      checkRateLimit(identifier, 5, 100);
    }
    // Wait for window to expire
    await new Promise(resolve => setTimeout(resolve, 150));
    // Should allow again
    expect(checkRateLimit(identifier, 5, 100)).toBe(true);
  });
});

describe("cleanupRateLimit", () => {
  it("should clean up old rate limit records", () => {
    const identifier = "test-cleanup";
    checkRateLimit(identifier, 10, 100);
    cleanupRateLimit(50);
    // After cleanup, should allow new requests
    expect(checkRateLimit(identifier, 10, 100)).toBe(true);
  });
});

