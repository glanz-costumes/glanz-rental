/**
 * Tests for lib/utils/customer.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  validatePhone,
  getProofTypeLabel,
  formatCustomerNumber,
  parseCustomerNumber,
  normalizePhone,
  hasActiveOrders,
  getCustomerDues,
} from "@/lib/utils/customer";
import type { Order } from "@/lib/types";

describe("validatePhone", () => {
  it("should return true for valid 10-digit phone number", () => {
    expect(validatePhone("1234567890")).toBe(true);
  });

  it("should return false for phone number with non-digits", () => {
    expect(validatePhone("123-456-7890")).toBe(false);
  });

  it("should return false for phone number that is too short", () => {
    expect(validatePhone("12345")).toBe(false);
  });

  it("should return false for phone number that is too long", () => {
    expect(validatePhone("12345678901")).toBe(false);
  });

  it("should return false for empty string", () => {
    expect(validatePhone("")).toBe(false);
  });

  it("should extract digits and validate length", () => {
    expect(validatePhone("+91 1234567890")).toBe(false); // Has +91 prefix
    expect(validatePhone("(123) 456-7890")).toBe(false); // Has formatting
  });
});

describe("getProofTypeLabel", () => {
  it("should return 'Aadhar' for aadhar type", () => {
    expect(getProofTypeLabel("aadhar")).toBe("Aadhar");
  });

  it("should return 'Passport' for passport type", () => {
    expect(getProofTypeLabel("passport")).toBe("Passport");
  });

  it("should return 'Voter ID' for voter type", () => {
    expect(getProofTypeLabel("voter")).toBe("Voter ID");
  });

  it("should return 'Others' for others type", () => {
    expect(getProofTypeLabel("others")).toBe("Others");
  });

  it("should return null for invalid type", () => {
    expect(getProofTypeLabel("invalid")).toBe(null);
  });

  it("should return null for null input", () => {
    expect(getProofTypeLabel(null)).toBe(null);
  });

  it("should return null for undefined input", () => {
    expect(getProofTypeLabel(undefined)).toBe(null);
  });

  it("should return null for empty string", () => {
    expect(getProofTypeLabel("")).toBe(null);
  });
});

describe("formatCustomerNumber", () => {
  it("should format single digit number correctly", () => {
    expect(formatCustomerNumber(1)).toBe("GLA-00001");
  });

  it("should format multi-digit number correctly", () => {
    expect(formatCustomerNumber(123)).toBe("GLA-00123");
  });

  it("should format large number correctly", () => {
    expect(formatCustomerNumber(99999)).toBe("GLA-99999");
  });

  it("should pad with zeros correctly", () => {
    expect(formatCustomerNumber(5)).toBe("GLA-00005");
  });
});

describe("parseCustomerNumber", () => {
  it("should parse valid customer number format", () => {
    expect(parseCustomerNumber("GLA-00001")).toBe(1);
  });

  it("should parse customer number with leading zeros", () => {
    expect(parseCustomerNumber("GLA-00123")).toBe(123);
  });

  it("should return null for invalid format", () => {
    expect(parseCustomerNumber("invalid")).toBe(null);
  });

  it("should return null for wrong prefix", () => {
    expect(parseCustomerNumber("ABC-00001")).toBe(null);
  });

  it("should return null for missing dash", () => {
    expect(parseCustomerNumber("GLA00001")).toBe(null);
  });

  it("should return null for empty string", () => {
    expect(parseCustomerNumber("")).toBe(null);
  });

  it("should handle large numbers", () => {
    expect(parseCustomerNumber("GLA-99999")).toBe(99999);
  });
});

describe("normalizePhone", () => {
  it("should remove non-digits from phone number", () => {
    expect(normalizePhone("123-456-7890")).toBe("1234567890");
  });

  it("should limit to 10 digits", () => {
    expect(normalizePhone("123456789012345")).toBe("1234567890");
  });

  it("should handle phone with country code", () => {
    expect(normalizePhone("+91 1234567890")).toBe("9112345678");
  });

  it("should handle phone with spaces", () => {
    expect(normalizePhone("123 456 7890")).toBe("1234567890");
  });

  it("should handle phone with parentheses", () => {
    expect(normalizePhone("(123) 456-7890")).toBe("1234567890");
  });

  it("should return empty string for empty input", () => {
    expect(normalizePhone("")).toBe("");
  });

  it("should handle phone shorter than 10 digits", () => {
    expect(normalizePhone("12345")).toBe("12345");
  });
});

describe("hasActiveOrders", () => {
  it("should return false for empty orders array", () => {
    expect(hasActiveOrders([])).toBe(false);
  });

  it("should return false for undefined orders", () => {
    expect(hasActiveOrders(undefined)).toBe(false);
  });

  it("should return true when order has active status", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(hasActiveOrders(orders)).toBe(true);
  });

  it("should return true when order has pending_return status", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "pending_return",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(hasActiveOrders(orders)).toBe(true);
  });

  it("should return false when all orders are completed", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "completed",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(hasActiveOrders(orders)).toBe(false);
  });

  it("should return false when all orders are cancelled", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "cancelled",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(hasActiveOrders(orders)).toBe(false);
  });

  it("should return true when at least one order is active", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "completed",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "active",
        total_amount: 2000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(hasActiveOrders(orders)).toBe(true);
  });
});

describe("getCustomerDues", () => {
  it("should return 0 for empty orders array", () => {
    expect(getCustomerDues([])).toBe(0);
  });

  it("should return 0 for undefined orders", () => {
    expect(getCustomerDues(undefined)).toBe(0);
  });

  it("should calculate dues from active orders", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "pending_return",
        total_amount: 2000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(3000);
  });

  it("should exclude completed orders from dues", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "completed",
        total_amount: 2000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(1000);
  });

  it("should exclude cancelled orders from dues", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "cancelled",
        total_amount: 2000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(1000);
  });

  it("should handle orders with zero amount", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 0,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(0);
  });

  it("should handle orders with undefined total_amount", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: undefined,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(0);
  });

  it("should sum multiple active orders", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "active",
        total_amount: 2000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
      {
        id: "3",
        customer_id: "customer-1",
        status: "pending_return",
        total_amount: 3000,
        start_date: new Date().toISOString(),
        end_date: new Date().toISOString(),
        created_at: new Date().toISOString(),
      } as Order,
    ];
    expect(getCustomerDues(orders)).toBe(6000);
  });
});

