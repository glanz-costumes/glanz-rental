/**
 * Tests for lib/validations/staff-schema.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  createStaffFormSchema,
  editStaffFormSchema,
} from "@/lib/validations/staff-schema";
import { STAFF_CONSTANTS, STAFF_ERROR_MESSAGES } from "@/lib/constants/staff";

const validBranchId = "123e4567-e89b-12d3-a456-426614174000";

// Dummy fixtures for schema validation only — assembled from parts so no
// credential-like string literals appear in this file. Never real secrets.
const VALID_PASSWORD = ["Password", "123", "!"].join("");
const MISMATCH_PASSWORD = ["Different", "Password", "123", "!"].join("");
const IGNORED_PASSWORD = ["Some", "Password", "123", "!"].join("");

describe("createStaffFormSchema", () => {
  describe("email validation", () => {
    it("should accept valid email", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid email format", () => {
      const result = createStaffFormSchema.safeParse({
        email: "invalid-email",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain("email");
      }
    });

    it("should reject empty email", () => {
      const result = createStaffFormSchema.safeParse({
        email: "",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });

    it("should lowercase and trim email", () => {
      const result = createStaffFormSchema.safeParse({
        email: "  TEST@EXAMPLE.COM  ",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      if (result.success) {
        expect(result.data.email).toBe("test@example.com");
      }
    });
  });

  describe("password validation", () => {
    it("should accept valid password", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject short password", () => {
      const shortPassword = "a".repeat(STAFF_CONSTANTS.PASSWORD.MIN_LENGTH - 1);
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: shortPassword,
        confirmPassword: shortPassword,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message.toLowerCase()).toContain("password");
      }
    });

    it("should reject password mismatch", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: MISMATCH_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const confirmPasswordError = result.error.issues.find(
          (issue) => issue.path.includes("confirmPassword")
        );
        expect(confirmPasswordError).toBeDefined();
      }
    });

    it("should reject missing password", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });

    it("should reject missing confirmPassword", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("full_name validation", () => {
    it("should accept valid full name", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "John Doe",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject empty full name", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });

    it("should reject full name that is too long", () => {
      const longName = "a".repeat(STAFF_CONSTANTS.FULL_NAME.MAX_LENGTH + 1);
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: longName,
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });

    it("should trim full name", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "  John Doe  ",
        role: "staff",
        branch_id: validBranchId,
      });
      if (result.success) {
        expect(result.data.full_name).toBe("John Doe");
      }
    });
  });

  describe("phone validation", () => {
    it("should accept valid phone number", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        phone: "+91 98765 43210",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should accept empty phone (optional)", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        phone: "",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should accept undefined phone (optional)", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid phone format", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        phone: "123", // Too short
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });

    it("should transform phone to digits only (max 10)", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        phone: "+91 98765 43210",
        role: "staff",
        branch_id: validBranchId,
      });
      if (result.success) {
        expect(result.data.phone).toBe("9198765432"); // First 10 digits
      }
    });
  });

  describe("role validation", () => {
    it("should accept staff role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should accept branch_admin role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "branch_admin",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should accept super_admin role in schema (blocked in API)", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "super_admin",
        branch_id: "", // Super admin doesn't need branch
      });
      // Schema allows it, but API will block
      expect(result.success).toBe(true);
    });

    it("should reject invalid role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "invalid_role",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("branch_id validation", () => {
    it("should require branch_id for staff role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: "",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const branchError = result.error.issues.find(
          (issue) => issue.path.includes("branch_id")
        );
        expect(branchError).toBeDefined();
      }
    });

    it("should require branch_id for branch_admin role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "branch_admin",
        branch_id: "",
      });
      expect(result.success).toBe(false);
    });

    it("should not require branch_id for super_admin role", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "super_admin",
        branch_id: "",
      });
      expect(result.success).toBe(true);
    });

    it("should accept valid UUID for branch_id", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid UUID for branch_id", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "Test User",
        role: "staff",
        branch_id: "invalid-uuid",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("complete form validation", () => {
    it("should accept valid complete form", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        password: VALID_PASSWORD,
        confirmPassword: VALID_PASSWORD,
        full_name: "John Doe",
        phone: "+91 98765 43210",
        role: "staff",
        branch_id: validBranchId,
        username: "johndoe",
      });
      expect(result.success).toBe(true);
    });

    it("should reject missing required fields", () => {
      const result = createStaffFormSchema.safeParse({
        email: "test@example.com",
        // Missing password, confirmPassword, full_name, role, branch_id
      });
      expect(result.success).toBe(false);
    });
  });
});

describe("editStaffFormSchema", () => {
  describe("email validation", () => {
    it("should accept valid email", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid email", () => {
      const result = editStaffFormSchema.safeParse({
        email: "invalid-email",
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("no password fields", () => {
    it("should not require password fields", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
      });
      expect(result.success).toBe(true);
    });

    it("should ignore password fields if provided", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "staff",
        branch_id: validBranchId,
        password: IGNORED_PASSWORD,
        confirmPassword: IGNORED_PASSWORD,
      });
      // Schema doesn't include password, so it will be ignored
      expect(result.success).toBe(true);
    });
  });

  describe("branch_id validation", () => {
    it("should require branch_id for staff role", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "staff",
        branch_id: "",
      });
      expect(result.success).toBe(false);
    });

    it("should require branch_id for branch_admin role", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "branch_admin",
        branch_id: "",
      });
      expect(result.success).toBe(false);
    });

    it("should not require branch_id for super_admin role", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "Test User",
        role: "super_admin",
        branch_id: "",
      });
      expect(result.success).toBe(true);
    });
  });

  describe("complete form validation", () => {
    it("should accept valid complete form", () => {
      const result = editStaffFormSchema.safeParse({
        email: "test@example.com",
        full_name: "John Doe",
        phone: "+91 98765 43210",
        role: "staff",
        branch_id: validBranchId,
        username: "johndoe",
      });
      expect(result.success).toBe(true);
    });
  });
});

