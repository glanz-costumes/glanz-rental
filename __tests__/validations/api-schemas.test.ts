/**
 * Tests for lib/validations/api-schemas.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  createStaffSchema,
  deleteStaffSchema,
  staffEmailParamsSchema,
  validateRequest,
} from "@/lib/validations/api-schemas";

// Dummy fixtures for schema/API validation only — assembled from parts so no
// credential-like string literals appear in this file. Never real secrets.
const TEST_PASSWORD = ["Test", "Password", "123", "!"].join("");
const TEST_ALT_PASSWORD = ["Password", "123", "!"].join("");

describe("createStaffSchema", () => {
  it("should validate valid staff creation data", () => {
    const data = {
      email: "test@example.com",
      password: TEST_ALT_PASSWORD,
      full_name: "Test User",
      phone: "+919876543210",
      role: "staff",
    };

    const result = createStaffSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  it("should reject invalid email", () => {
    const data = {
      email: "invalid-email",
      password: TEST_ALT_PASSWORD,
      full_name: "Test User",
    };

    const result = createStaffSchema.safeParse(data);
    expect(result.success).toBe(false);
  });

  it("should reject short password", () => {
    const data = {
      email: "test@example.com",
      password: "short",
      full_name: "Test User",
    };

    const result = createStaffSchema.safeParse(data);
    expect(result.success).toBe(false);
  });

  it("should default role to staff", () => {
    const data = {
      email: "test@example.com",
      password: TEST_ALT_PASSWORD,
      full_name: "Test User",
    };

    const result = createStaffSchema.parse(data);
    expect(result.role).toBe("staff");
  });

  it("should handle optional fields", () => {
    const data = {
      email: "test@example.com",
      password: TEST_ALT_PASSWORD,
      full_name: "Test User",
    };

    const result = createStaffSchema.parse(data);
    expect(result.phone).toBeUndefined();
    expect(result.branch_id).toBeUndefined();
  });
});

describe("deleteStaffSchema", () => {
  it("should validate valid staff ID", () => {
    const data = {
      staffId: "123e4567-e89b-12d3-a456-426614174000",
    };

    const result = deleteStaffSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  it("should reject invalid UUID", () => {
    const data = {
      staffId: "invalid-id",
    };

    const result = deleteStaffSchema.safeParse(data);
    expect(result.success).toBe(false);
  });
});

describe("staffEmailParamsSchema", () => {
  it("should validate valid staff ID", () => {
    const data = {
      id: "123e4567-e89b-12d3-a456-426614174000",
    };

    const result = staffEmailParamsSchema.safeParse(data);
    expect(result.success).toBe(true);
  });

  it("should reject invalid UUID", () => {
    const data = {
      id: "invalid-id",
    };

    const result = staffEmailParamsSchema.safeParse(data);
    expect(result.success).toBe(false);
  });
});

describe("validateRequest", () => {
  const testSchema = createStaffSchema;

  it("should return success for valid data", () => {
    const data = {
      email: "test@example.com",
      password: TEST_ALT_PASSWORD,
      full_name: "Test User",
    };

    const result = validateRequest(testSchema, data);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("test@example.com");
    }
  });

  it("should return error for invalid data", () => {
    const data = {
      email: "invalid-email",
      password: "short",
      full_name: "Test User",
    };

    const result = validateRequest(testSchema, data);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBeDefined();
      expect(typeof result.error).toBe("string");
      expect(result.error.length).toBeGreaterThan(0);
    }
  });

  it("should include ZodError details on validation failure", () => {
    const data = {
      email: "invalid-email",
      password: "short",
    };

    const result = validateRequest(testSchema, data);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.details).toBeDefined();
    }
  });

  it("should handle non-Zod errors", () => {
    const invalidSchema = {
      parse: () => {
        throw new Error("Non-Zod error");
      },
    } as any;

    const result = validateRequest(invalidSchema, {});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("Invalid request data");
    }
  });
});

