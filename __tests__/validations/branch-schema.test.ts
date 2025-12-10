/**
 * Unit tests for branch validation schema
 * 
 * @module __tests__/validations/branch-schema
 */

import { describe, it, expect } from "vitest";
import { branchFormSchema } from "@/lib/validations/branch-schema";

describe("branchFormSchema", () => {
  describe("name validation", () => {
    it("should accept valid branch name", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main St",
      });
      expect(result.success).toBe(true);
    });

    it("should reject empty name", () => {
      const result = branchFormSchema.safeParse({
        name: "",
        address: "123 Main St",
      });
      expect(result.success).toBe(false);
    });

    it("should reject name that is too long", () => {
      const longName = "a".repeat(101);
      const result = branchFormSchema.safeParse({
        name: longName,
        address: "123 Main St",
      });
      expect(result.success).toBe(false);
    });

    it("should reject name with invalid characters", () => {
      const result = branchFormSchema.safeParse({
        name: "Branch<script>",
        address: "123 Main St",
      });
      expect(result.success).toBe(false);
    });
  });

  describe("address validation", () => {
    it("should accept valid address", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main Street, City, State 12345",
      });
      expect(result.success).toBe(true);
    });

    it("should reject empty address", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "",
      });
      expect(result.success).toBe(false);
    });

    it("should reject address that is too long", () => {
      const longAddress = "a".repeat(501);
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: longAddress,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("phone validation", () => {
    it("should accept valid phone number", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main St",
        phone: "+91 98765 43210",
      });
      expect(result.success).toBe(true);
    });

    it("should accept empty phone (optional)", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main St",
        phone: "",
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid phone format", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main St",
        phone: "123", // Too short
      });
      expect(result.success).toBe(false);
    });
  });

  describe("complete form validation", () => {
    it("should accept valid complete form", () => {
      const result = branchFormSchema.safeParse({
        name: "Main Branch",
        address: "123 Main Street, City",
        phone: "+91 98765 43210",
      });
      expect(result.success).toBe(true);
    });

    it("should trim whitespace", () => {
      const result = branchFormSchema.safeParse({
        name: "  Main Branch  ",
        address: "  123 Main St  ",
        phone: "  +91 98765 43210  ",
      });

      if (result.success) {
        expect(result.data.name).toBe("Main Branch");
        expect(result.data.address).toBe("123 Main St");
        expect(result.data.phone).toBe("+91 98765 43210");
      }
    });
  });
});

