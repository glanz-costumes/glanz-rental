/**
 * Tests for domain/customers/customers.rules.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  validateCustomerDeletion,
  canDeleteCustomer,
  getCustomerDeletionErrorMessage,
  calculateCustomerDues,
  calculateCustomerStats,
  validateCustomerPhoneUniqueness,
  canToggleCustomerActiveStatus,
  getCustomerDeactivationErrorMessage,
} from "@/domain/customers/customers.rules";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import type { Customer, Order } from "@/lib/types";

describe("validateCustomerDeletion", () => {
  let mockSupabase: SupabaseClient;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    } as unknown as SupabaseClient;
  });

  it("should allow deletion when customer has no orders", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).resolves.not.toThrow();
  });

  it("should allow deletion when all orders are completed", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          { id: "1", status: "completed" },
          { id: "2", status: "completed" },
        ],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).resolves.not.toThrow();
  });

  it("should allow deletion when all orders are cancelled", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          { id: "1", status: "cancelled" },
          { id: "2", status: "cancelled" },
        ],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).resolves.not.toThrow();
  });

  it("should reject deletion when customer has active orders", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          { id: "1", status: "active" },
          { id: "2", status: "completed" },
        ],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(AppError);
    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(
      "Cannot delete customer with active orders"
    );
  });

  it("should reject deletion when customer has pending_return orders", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: "1", status: "pending_return" }],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(AppError);
  });

  it("should reject deletion when customer has scheduled orders", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: "1", status: "scheduled" }],
        error: null,
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(AppError);
  });

  it("should handle database errors", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "Database error" },
      }),
    });

    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(AppError);
    await expect(validateCustomerDeletion(mockSupabase, "customer-1")).rejects.toThrow(
      "Failed to check for existing orders"
    );
  });
});

describe("canDeleteCustomer", () => {
  let mockSupabase: SupabaseClient;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    } as unknown as SupabaseClient;
  });

  it("should return true when customer can be deleted", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [],
        error: null,
      }),
    });

    const result = await canDeleteCustomer(mockSupabase, "customer-1");
    expect(result).toBe(true);
  });

  it("should return false when customer cannot be deleted", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: "1", status: "active" }],
        error: null,
      }),
    });

    const result = await canDeleteCustomer(mockSupabase, "customer-1");
    expect(result).toBe(false);
  });

  it("should re-throw server errors", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "Database error" },
      }),
    });

    await expect(canDeleteCustomer(mockSupabase, "customer-1")).rejects.toThrow(AppError);
  });
});

describe("getCustomerDeletionErrorMessage", () => {
  let mockSupabase: SupabaseClient;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
    } as unknown as SupabaseClient;
  });

  it("should return null when customer can be deleted", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [],
        error: null,
      }),
    });

    const result = await getCustomerDeletionErrorMessage(mockSupabase, "customer-1");
    expect(result).toBe(null);
  });

  it("should return error message when customer cannot be deleted", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: "1", status: "active" }],
        error: null,
      }),
    });

    const result = await getCustomerDeletionErrorMessage(mockSupabase, "customer-1");
    expect(result).toBeTruthy();
    expect(result).toContain("active orders");
  });

  it("should include customer name in error message", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [{ id: "1", status: "active" }],
        error: null,
      }),
    });

    const result = await getCustomerDeletionErrorMessage(mockSupabase, "customer-1", "John Doe");
    expect(result).toContain('"John Doe"');
    expect(result).toContain("active orders");
  });
});

describe("calculateCustomerDues", () => {
  it("should return empty map for empty orders", () => {
    const result = calculateCustomerDues([]);
    expect(result.size).toBe(0);
  });

  it("should calculate dues for active orders", () => {
    const orders = [
      { customer_id: "customer-1", total_amount: 1000, status: "active" },
      { customer_id: "customer-1", total_amount: 2000, status: "pending_return" },
      { customer_id: "customer-2", total_amount: 3000, status: "active" },
    ];
    const result = calculateCustomerDues(orders);
    expect(result.get("customer-1")).toBe(3000);
    expect(result.get("customer-2")).toBe(3000);
  });

  it("should exclude completed orders from dues", () => {
    const orders = [
      { customer_id: "customer-1", total_amount: 1000, status: "active" },
      { customer_id: "customer-1", total_amount: 2000, status: "completed" },
    ];
    const result = calculateCustomerDues(orders);
    expect(result.get("customer-1")).toBe(1000);
  });

  it("should handle zero amounts", () => {
    const orders = [
      { customer_id: "customer-1", total_amount: 0, status: "active" },
    ];
    const result = calculateCustomerDues(orders);
    expect(result.get("customer-1")).toBe(0);
  });
});

describe("calculateCustomerStats", () => {
  it("should return zero stats for empty orders", () => {
    const result = calculateCustomerStats([]);
    expect(result).toEqual({
      totalOrders: 0,
      totalSpent: 0,
      activeOrders: 0,
      activeDeposits: 0,
    });
  });

  it("should return zero stats for undefined orders", () => {
    const result = calculateCustomerStats(undefined);
    expect(result).toEqual({
      totalOrders: 0,
      totalSpent: 0,
      activeOrders: 0,
      activeDeposits: 0,
    });
  });

  it("should calculate total orders correctly", () => {
    const orders: Order[] = [
      { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
      { id: "2", customer_id: "customer-1", status: "completed", total_amount: 2000 } as Order,
    ];
    const result = calculateCustomerStats(orders);
    expect(result.totalOrders).toBe(2);
  });

  it("should calculate total spent correctly", () => {
    const orders: Order[] = [
      { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
      { id: "2", customer_id: "customer-1", status: "completed", total_amount: 2000 } as Order,
    ];
    const result = calculateCustomerStats(orders);
    expect(result.totalSpent).toBe(3000);
  });

  it("should calculate active orders correctly", () => {
    const orders: Order[] = [
      { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
      { id: "2", customer_id: "customer-1", status: "pending_return", total_amount: 2000 } as Order,
      { id: "3", customer_id: "customer-1", status: "completed", total_amount: 3000 } as Order,
    ];
    const result = calculateCustomerStats(orders);
    expect(result.activeOrders).toBe(2);
  });

  it("should calculate active deposits correctly", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
        security_deposit_collected: true,
        security_deposit_refunded: false,
        security_deposit_amount: "5000",
      } as Order,
      {
        id: "2",
        customer_id: "customer-1",
        status: "active",
        total_amount: 2000,
        security_deposit_collected: true,
        security_deposit_refunded: true,
        security_deposit_amount: "3000",
      } as Order,
    ];
    const result = calculateCustomerStats(orders);
    expect(result.activeDeposits).toBe(5000);
  });

  it("should handle orders without security deposits", () => {
    const orders: Order[] = [
      {
        id: "1",
        customer_id: "customer-1",
        status: "active",
        total_amount: 1000,
      } as Order,
    ];
    const result = calculateCustomerStats(orders);
    expect(result.activeDeposits).toBe(0);
  });
});

describe("validateCustomerPhoneUniqueness", () => {
  let mockSupabase: SupabaseClient;

  beforeEach(() => {
    mockSupabase = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
    } as unknown as SupabaseClient;
  });

  it("should pass when phone is unique", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    await expect(
      validateCustomerPhoneUniqueness(mockSupabase, "1234567890")
    ).resolves.not.toThrow();
  });

  it("should reject when phone already exists", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "customer-1", name: "John Doe" },
        error: null,
      }),
    });

    await expect(validateCustomerPhoneUniqueness(mockSupabase, "1234567890")).rejects.toThrow(
      AppError
    );
    await expect(validateCustomerPhoneUniqueness(mockSupabase, "1234567890")).rejects.toThrow(
      "Phone number already exists"
    );
  });

  it("should exclude customer ID when provided", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    await expect(
      validateCustomerPhoneUniqueness(mockSupabase, "1234567890", "customer-1")
    ).resolves.not.toThrow();
  });

  it("should reject phone number that is not 10 digits", async () => {
    await expect(
      validateCustomerPhoneUniqueness(mockSupabase, "12345")
    ).rejects.toThrow(AppError);
    await expect(
      validateCustomerPhoneUniqueness(mockSupabase, "12345")
    ).rejects.toThrow("exactly 10 digits");
  });

  it("should normalize phone number before validation", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: null,
        error: null,
      }),
    });

    await expect(
      validateCustomerPhoneUniqueness(mockSupabase, "123-456-7890")
    ).resolves.not.toThrow();
  });

  it("should handle database errors", async () => {
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      neq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "Database error" },
      }),
    });

    await expect(validateCustomerPhoneUniqueness(mockSupabase, "1234567890")).rejects.toThrow(
      AppError
    );
  });
});

describe("canToggleCustomerActiveStatus", () => {
  it("should return true for any customer (no restrictions)", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(canToggleCustomerActiveStatus(customer)).toBe(true);
  });
});

describe("getCustomerDeactivationErrorMessage", () => {
  it("should return null (no restrictions)", () => {
    const customer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;
    expect(getCustomerDeactivationErrorMessage(customer)).toBe(null);
  });
});

