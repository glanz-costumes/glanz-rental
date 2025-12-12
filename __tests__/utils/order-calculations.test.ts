/**
 * Tests for lib/utils/order-calculations.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
// Updated to use domain layer
import {
  calculateDepositBalance,
  calculateDamageDue,
  getOrderType,
  calculateRefundableAmount,
  canRefundDeposit,
  needsAdditionalCollection,
  getAmountToCollect,
  determineOrderStatus,
  getStatusLabel,
  formatCurrency,
  isOrderLate,
  canEditScheduledOrder,
  calculateRecommendedDeposit,
} from "@/domain/orders";
import type { Order } from "@/lib/types";

describe("calculateDepositBalance", () => {
  it("should calculate balance from transactions", () => {
    const order = {} as Order;
    const transactions = [
      { type: "deposit_collect", amount: 1000 },
      { type: "deposit_refund", amount: 300 },
    ];
    
    const balance = calculateDepositBalance(order, transactions);
    expect(balance).toBe(700);
  });

  it("should use order fields when no transactions", () => {
    const order = {
      security_deposit_amount: 1000,
      security_deposit_refunded_amount: 300,
    } as Order;
    
    const balance = calculateDepositBalance(order);
    expect(balance).toBe(700);
  });

  it("should return 0 for negative balance", () => {
    const order = {} as Order;
    const transactions = [
      { type: "deposit_refund", amount: 1000 },
    ];
    
    const balance = calculateDepositBalance(order, transactions);
    expect(balance).toBe(0);
  });
});

describe("calculateDamageDue", () => {
  it("should calculate damage due from transactions", () => {
    const order = { damage_fee_total: 500 } as Order;
    const transactions = [
      { type: "damage_collect", amount: 200 },
    ];
    
    const due = calculateDamageDue(order, transactions);
    expect(due).toBe(300);
  });

  it("should use order fields when no transactions", () => {
    const order = {
      damage_fee_total: 500,
      damage_fee_collected: 200,
    } as Order;
    
    const due = calculateDamageDue(order);
    expect(due).toBe(300);
  });
});

describe("getOrderType", () => {
  it("should return scheduled for future date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(getOrderType(futureDate.toISOString())).toBe("scheduled");
  });

  it("should return active for past/today date", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    expect(getOrderType(pastDate.toISOString())).toBe("active");
  });
});

describe("calculateRefundableAmount", () => {
  it("should return full deposit balance (no deductions)", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
      gst_amount: 50,
      damage_fee_total: 100,
      late_fee: 50,
    } as unknown as Order;
    
    // Security deposit is fully refundable - no deductions for rental, GST, damages, or late fees
    const refundable = calculateRefundableAmount(order);
    expect(refundable).toBe(1000); // Full deposit balance
  });

  it("should calculate deposit balance if not provided", () => {
    const order = {
      security_deposit_amount: 2000,
      security_deposit_refunded_amount: 500,
      subtotal: 1000,
      gst_amount: 100,
      damage_fee_total: 200,
      late_fee: 100,
    } as unknown as Order;
    
    // Should return deposit balance (2000 - 500 = 1500), not affected by rental/fees
    const refundable = calculateRefundableAmount(order);
    expect(refundable).toBe(1500); // Full deposit balance
  });
});

describe("canRefundDeposit", () => {
  it("should return true when conditions met", () => {
    const order = {
      security_deposit_collected: true,
      status: "completed",
      deposit_balance: 1000,
      subtotal: 500,
      gst_amount: 50,
    } as Order;
    
    expect(canRefundDeposit(order)).toBe(true);
  });

  it("should return false when no deposit collected", () => {
    const order = {
      status: "completed",
    } as Order;
    
    expect(canRefundDeposit(order)).toBe(false);
  });

  it("should return false when no returns", () => {
    const order = {
      security_deposit_collected: true,
      status: "active",
      deposit_balance: 1000,
    } as Order;
    
    expect(canRefundDeposit(order)).toBe(false);
  });
});

describe("needsAdditionalCollection", () => {
  it("should always return false (security deposit is separate from rental amounts)", () => {
    const order = {
      deposit_balance: 100,
      subtotal: 500,
    } as unknown as Order;
    
    // Security deposit is separate from rental amounts - no additional collection needed
    expect(needsAdditionalCollection(order)).toBe(false);
  });

  it("should return false for positive balance", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
    } as unknown as Order;
    
    expect(needsAdditionalCollection(order)).toBe(false);
  });
});

describe("getAmountToCollect", () => {
  it("should always return 0 (security deposit is separate from rental amounts)", () => {
    const order = {
      deposit_balance: 100,
      subtotal: 500,
    } as unknown as Order;
    
    // Security deposit is separate from rental amounts - no collection needed
    expect(getAmountToCollect(order)).toBe(0);
  });

  it("should return 0 for positive balance", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
    } as unknown as Order;
    
    expect(getAmountToCollect(order)).toBe(0);
  });
});

describe("determineOrderStatus", () => {
  it("should return cancelled for cancelled orders", () => {
    const order = { status: "cancelled" } as Order;
    expect(determineOrderStatus(order)).toBe("cancelled");
  });

  it("should return completed when all items returned", () => {
    const order = {
      status: "active",
      items: [
        { return_status: "returned", returned_quantity: 2, quantity: 2 },
      ],
    } as Order;
    
    expect(determineOrderStatus(order)).toBe("completed");
  });

  it("should return active for ongoing orders", () => {
    const order = {
      status: "active",
      items: [],
    } as Order;
    
    expect(determineOrderStatus(order)).toBe("active");
  });
});

describe("getStatusLabel", () => {
  it("should return correct labels", () => {
    expect(getStatusLabel("scheduled")).toBe("Scheduled");
    expect(getStatusLabel("completed")).toBe("Completed");
    expect(getStatusLabel("cancelled")).toBe("Cancelled");
    expect(getStatusLabel("flagged")).toBe("Review Required");
  });
});

describe("formatCurrency", () => {
  it("should format currency correctly", () => {
    expect(formatCurrency(1000)).toContain("₹");
    expect(formatCurrency(1234.56)).toContain("1,234.56");
  });
});

describe("isOrderLate", () => {
  it("should return true for past end date", () => {
    const order = {
      end_date: new Date(Date.now() - 86400000).toISOString(),
      status: "active",
    } as Order;
    
    expect(isOrderLate(order)).toBe(true);
  });

  it("should return false for completed orders", () => {
    const order = {
      end_date: new Date(Date.now() - 86400000).toISOString(),
      status: "completed",
    } as Order;
    
    expect(isOrderLate(order)).toBe(false);
  });
});

describe("canEditScheduledOrder", () => {
  it("should return true for future scheduled order", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    
    const order = {
      status: "scheduled",
      start_date: futureDate.toISOString(),
      start_datetime: futureDate.toISOString(),
    } as Order;
    
    expect(canEditScheduledOrder(order)).toBe(true);
  });

  it("should return false for past scheduled order", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    
    const order = {
      status: "scheduled",
      start_date: pastDate.toISOString(),
      start_datetime: pastDate.toISOString(),
    } as Order;
    
    expect(canEditScheduledOrder(order)).toBe(false);
  });
});

describe("calculateRecommendedDeposit", () => {
  it("should calculate 30% of total with minimum", () => {
    expect(calculateRecommendedDeposit(1000)).toBe(500); // 30% = 300, but min is 500
    expect(calculateRecommendedDeposit(2000)).toBe(600); // 30% = 600
  });
});

