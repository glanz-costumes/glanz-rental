/**
 * Unit tests for sanitization utilities
 * 
 * @module __tests__/utils/sanitize
 */

import { describe, it, expect } from "vitest";
import {
  sanitizeString,
  sanitizePhone,
  sanitizeBranchName,
  sanitizeAddress,
  sanitizeBranchFormData,
} from "@/lib/utils/sanitize";

describe("sanitizeString", () => {
  it("should remove HTML tags", () => {
    expect(sanitizeString("<script>alert('xss')</script>")).toBe("alert('xss')");
    expect(sanitizeString("<div>Hello</div>")).toBe("Hello");
  });

  it("should remove javascript: protocol", () => {
    expect(sanitizeString("javascript:alert('xss')")).toBe("alert('xss')");
  });

  it("should trim whitespace", () => {
    expect(sanitizeString("  hello  ")).toBe("hello");
  });

  it("should limit length", () => {
    const longString = "a".repeat(2000);
    expect(sanitizeString(longString, 100).length).toBeLessThanOrEqual(100);
  });

  it("should handle empty strings", () => {
    expect(sanitizeString("")).toBe("");
  });

  it("should handle non-string input", () => {
    expect(sanitizeString(null as any)).toBe("");
    expect(sanitizeString(undefined as any)).toBe("");
  });
});

describe("sanitizePhone edge cases", () => {
  it("should handle non-string input", () => {
    // Test line 54: typeof phone !== "string" check
    expect(sanitizePhone(null as any)).toBe("");
    expect(sanitizePhone(undefined as any)).toBe("");
    expect(sanitizePhone(123 as any)).toBe("");
    expect(sanitizePhone({} as any)).toBe("");
    expect(sanitizePhone([] as any)).toBe("");
  });

  it("should trim phone numbers", () => {
    expect(sanitizePhone("  +91 1234567890  ")).toBe("+91 1234567890");
  });
});

describe("sanitizePhone", () => {
  it("should allow valid phone characters", () => {
    expect(sanitizePhone("+91 98765 43210")).toBe("+91 98765 43210");
    expect(sanitizePhone("(123) 456-7890")).toBe("(123) 456-7890");
  });

  it("should remove invalid characters", () => {
    expect(sanitizePhone("+91 98765-43210<script>")).toBe("+91 98765-43210");
  });

  it("should limit length", () => {
    const longPhone = "+91 " + "1".repeat(30);
    expect(sanitizePhone(longPhone).length).toBeLessThanOrEqual(20);
  });
});

describe("sanitizeBranchName", () => {
  it("should allow safe characters", () => {
    expect(sanitizeBranchName("Main Branch & Co.")).toBe("Main Branch & Co.");
    expect(sanitizeBranchName("Downtown (Main)")).toBe("Downtown (Main)");
  });

  it("should remove dangerous characters", () => {
    expect(sanitizeBranchName("<script>Branch</script>")).toBe("Branch");
  });

  it("should handle non-string input", () => {
    // Test line 72: typeof name !== "string" check
    expect(sanitizeBranchName(null as any)).toBe("");
    expect(sanitizeBranchName(undefined as any)).toBe("");
    expect(sanitizeBranchName(123 as any)).toBe("");
    expect(sanitizeBranchName({} as any)).toBe("");
    expect(sanitizeBranchName([] as any)).toBe("");
  });
});

describe("sanitizeAddress", () => {
  it("should sanitize address", () => {
    expect(sanitizeAddress("123 Main St, City")).toBe("123 Main St, City");
  });

  it("should remove HTML tags", () => {
    expect(sanitizeAddress("<div>123 St</div>")).toBe("123 St");
  });

  it("should handle non-string input", () => {
    // Test line 88: typeof address !== "string" check
    expect(sanitizeAddress(null as any)).toBe("");
    expect(sanitizeAddress(undefined as any)).toBe("");
    expect(sanitizeAddress(123 as any)).toBe("");
    expect(sanitizeAddress({} as any)).toBe("");
    expect(sanitizeAddress([] as any)).toBe("");
  });
});

describe("sanitizeBranchFormData", () => {
  it("should sanitize all fields", () => {
    const data = {
      name: "<script>Branch</script>",
      address: "<div>123 St</div>",
      phone: "+91 98765<script>43210</script>",
    };

    const result = sanitizeBranchFormData(data);

    expect(result.name).not.toContain("<script>");
    expect(result.address).not.toContain("<div>");
    expect(result.phone).not.toContain("<script>");
  });

  it("should handle optional phone", () => {
    const data = {
      name: "Branch",
      address: "123 St",
    };

    const result = sanitizeBranchFormData(data as any);
    expect(result.phone).toBeUndefined();
  });
});

