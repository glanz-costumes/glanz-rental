/**
 * Tests for domain/orders/order-calculations.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  calculateDepositBalance,
  calculateDamageDue,
  calculateLineTotal,
  calculateSubtotal,
  calculateGst,
  calculateGrandTotal,
  calculateRefundableAmount,
  needsAdditionalCollection,
  getAmountToCollect,
  calculateRecommendedDeposit,
  formatCurrency,
} from "@/domain/orders";
import type { Order, OrderItem } from "@/lib/types";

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

  it("should handle multiple transactions", () => {
    const order = {} as Order;
    const transactions = [
      { type: "deposit_collect", amount: 500 },
      { type: "deposit_collect", amount: 500 },
      { type: "deposit_refund", amount: 200 },
      { type: "deposit_refund", amount: 100 },
    ];
    
    const balance = calculateDepositBalance(order, transactions);
    expect(balance).toBe(700);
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

  it("should return 0 when fully collected", () => {
    const order = { damage_fee_total: 500 } as Order;
    const transactions = [
      { type: "damage_collect", amount: 500 },
    ];
    
    const due = calculateDamageDue(order, transactions);
    expect(due).toBe(0);
  });
});

describe("calculateLineTotal", () => {
  it("should calculate line total correctly", () => {
    expect(calculateLineTotal(2, 500)).toBe(1000);
    expect(calculateLineTotal(1, 100)).toBe(100);
    expect(calculateLineTotal(0, 500)).toBe(0);
  });

  it("should handle decimal prices", () => {
    expect(calculateLineTotal(2, 99.99)).toBe(199.98);
  });
});

describe("calculateSubtotal", () => {
  it("should calculate subtotal from items", () => {
    const items: OrderItem[] = [
      { quantity: 2, price_per_day: 500, line_total: 1000 } as OrderItem,
      { quantity: 1, price_per_day: 300, line_total: 300 } as OrderItem,
    ];
    
    const subtotal = calculateSubtotal(items);
    expect(subtotal).toBe(1300);
  });

  it("should calculate line_total if missing", () => {
    const items: OrderItem[] = [
      { quantity: 2, price_per_day: 500 } as OrderItem,
      { quantity: 1, price_per_day: 300 } as OrderItem,
    ];
    
    const subtotal = calculateSubtotal(items);
    expect(subtotal).toBe(1300);
  });

  it("should return 0 for empty items", () => {
    expect(calculateSubtotal([])).toBe(0);
  });

  it("should handle null/undefined items", () => {
    expect(calculateSubtotal(null as any)).toBe(0);
    expect(calculateSubtotal(undefined as any)).toBe(0);
  });
});

describe("calculateGst", () => {
  it("should calculate GST when not included", () => {
    const gst = calculateGst(1000, 5.0, false);
    expect(gst).toBe(50); // 5% of 1000
  });

  it("should extract GST when included", () => {
    const gst = calculateGst(1050, 5.0, true);
    // GST included: 1050 * (5/100) / (1 + 5/100) = 50
    expect(gst).toBeCloseTo(50, 2);
  });

  it("should handle zero subtotal", () => {
    expect(calculateGst(0, 5.0, false)).toBe(0);
  });

  it("should handle different GST rates", () => {
    expect(calculateGst(1000, 18.0, false)).toBe(180);
  });
});

describe("calculateGrandTotal", () => {
  it("should calculate total without GST", () => {
    const total = calculateGrandTotal(1000, false, 5.0, false);
    expect(total).toBe(1000);
  });

  it("should calculate total with GST (not included)", () => {
    const total = calculateGrandTotal(1000, true, 5.0, false);
    expect(total).toBe(1050); // 1000 + 50 GST
  });

  it("should calculate total with GST (included)", () => {
    const total = calculateGrandTotal(1050, true, 5.0, true);
    expect(total).toBe(1050); // GST already included
  });

  it("should round to 2 decimal places", () => {
    const total = calculateGrandTotal(1000.123, true, 5.0, false);
    // 1000.123 + (1000.123 * 0.05) = 1000.123 + 50.00615 = 1050.12915 ≈ 1050.13
    expect(total).toBeCloseTo(1050.13, 2);
  });
});

describe("calculateRefundableAmount", () => {
  it("should calculate refundable amount correctly", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
      gst_amount: 50,
      damage_fee_total: 100,
      late_fee: 50,
    } as Order;
    
    const refundable = calculateRefundableAmount(order);
    expect(refundable).toBe(300); // 1000 - 500 - 50 - 100 - 50
  });

  it("should return negative for amount to collect", () => {
    const order = {
      deposit_balance: 100,
      subtotal: 500,
      gst_amount: 50,
    } as Order;
    
    const refundable = calculateRefundableAmount(order);
    expect(refundable).toBe(-450); // Customer owes money
  });

  it("should handle missing fields", () => {
    const order = {
      deposit_balance: 1000,
    } as Order;
    
    const refundable = calculateRefundableAmount(order);
    expect(refundable).toBe(1000);
  });
});

describe("needsAdditionalCollection", () => {
  it("should return true for negative balance", () => {
    const order = {
      deposit_balance: 100,
      subtotal: 500,
    } as Order;
    
    expect(needsAdditionalCollection(order)).toBe(true);
  });

  it("should return false for positive balance", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
    } as Order;
    
    expect(needsAdditionalCollection(order)).toBe(false);
  });
});

describe("getAmountToCollect", () => {
  it("should return amount to collect for negative balance", () => {
    const order = {
      deposit_balance: 100,
      subtotal: 500,
    } as Order;
    
    const amount = getAmountToCollect(order);
    expect(amount).toBeGreaterThan(0);
  });

  it("should return 0 for positive balance", () => {
    const order = {
      deposit_balance: 1000,
      subtotal: 500,
    } as Order;
    
    expect(getAmountToCollect(order)).toBe(0);
  });
});

describe("calculateRecommendedDeposit", () => {
  it("should calculate 30% with minimum ₹500", () => {
    expect(calculateRecommendedDeposit(1000)).toBe(500); // 30% = 300, but min is 500
    expect(calculateRecommendedDeposit(2000)).toBe(600); // 30% = 600
    expect(calculateRecommendedDeposit(10000)).toBe(3000); // 30% = 3000
  });

  it("should round to nearest integer", () => {
    expect(calculateRecommendedDeposit(1666.67)).toBe(500); // 30% = 500.001, min is 500
  });
});

describe("formatCurrency", () => {
  it("should format currency correctly", () => {
    expect(formatCurrency(1000)).toBe("₹1,000.00");
    expect(formatCurrency(1234.56)).toBe("₹1,234.56");
    expect(formatCurrency(0)).toBe("₹0.00");
  });

  it("should handle large numbers", () => {
    expect(formatCurrency(1000000)).toBe("₹10,00,000.00");
  });

  it("should handle negative numbers", () => {
    expect(formatCurrency(-100)).toBe("₹-100.00");
  });
});

