/**
 * Tests for domain/orders/order-permissions.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  canCancelOrder,
  canEditScheduledOrder,
  canRefundDeposit,
  canStartRental,
  canEditOrder,
} from "@/domain/orders";
import type { Order, OrderItem } from "@/lib/types";
import { differenceInMinutes } from "date-fns";

describe("canCancelOrder", () => {
  it("should return false for cancelled orders", () => {
    const order = { status: "cancelled" } as unknown as Order;
    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return false for completed orders", () => {
    const order = { status: "completed" } as unknown as Order;
    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return false for partially_returned orders", () => {
    const order = { status: "partially_returned" } as unknown as Order;
    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return false for flagged orders", () => {
    const order = { status: "flagged" } as unknown as Order;
    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return false when items have been returned", () => {
    const order = {
      status: "active",
      items: [
        { returned_quantity: 1, quantity: 2 } as unknown as OrderItem,
      ],
    } as unknown as Order;

    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return false when items have damage", () => {
    const order = {
      status: "active",
      items: [
        { damage_fee: 100 } as unknown as OrderItem,
      ],
    } as unknown as Order;

    expect(canCancelOrder(order)).toBe(false);
  });

  it("should return true for scheduled orders", () => {
    const order = { status: "scheduled" } as unknown as Order;
    expect(canCancelOrder(order)).toBe(true);
  });

  it("should return true for active orders within 10 minutes", () => {
    const now = new Date();
    const order = {
      status: "active",
      created_at: new Date(now.getTime() - 5 * 60 * 1000).toISOString(), // 5 minutes ago
      start_datetime: new Date(now.getTime() - 5 * 60 * 1000).toISOString(),
      items: [],
    } as unknown as Order;

    expect(canCancelOrder(order)).toBe(true);
  });

  it("should return false for active orders after 10 minutes", () => {
    const now = new Date();
    const order = {
      status: "active",
      created_at: new Date(now.getTime() - 15 * 60 * 1000).toISOString(), // 15 minutes ago
      start_datetime: new Date(now.getTime() - 15 * 60 * 1000).toISOString(),
      items: [],
    } as unknown as Order;

    expect(canCancelOrder(order)).toBe(false);
  });
});

describe("canEditScheduledOrder", () => {
  it("should return false for non-scheduled orders", () => {
    const order = { status: "active" } as unknown as Order;
    expect(canEditScheduledOrder(order)).toBe(false);
  });

  it("should return true for future scheduled orders", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    const order = {
      status: "scheduled",
      start_date: futureDate.toISOString(),
      start_datetime: futureDate.toISOString(),
    } as unknown as Order;

    expect(canEditScheduledOrder(order)).toBe(true);
  });

  it("should return false for past scheduled orders", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const order = {
      status: "scheduled",
      start_date: pastDate.toISOString(),
      start_datetime: pastDate.toISOString(),
    } as unknown as Order;

    expect(canEditScheduledOrder(order)).toBe(false);
  });

  it("should return false when no start date", () => {
    const order = {
      status: "scheduled",
    } as unknown as Order;

    expect(canEditScheduledOrder(order)).toBe(false);
  });
});

describe("canRefundDeposit", () => {
  it("should return false when no deposit collected", () => {
    const order = {
      status: "completed",
    } as unknown as Order;

    expect(canRefundDeposit(order)).toBe(false);
  });

  it("should return false when no returns", () => {
    const order = {
      security_deposit_collected: true,
      status: "active",
      deposit_balance: 1000,
    } as unknown as Order;

    expect(canRefundDeposit(order)).toBe(false);
  });

  it("should return true when conditions met", () => {
    const order = {
      security_deposit_collected: true,
      status: "completed",
      deposit_balance: 1000,
    } as unknown as Order;

    expect(canRefundDeposit(order)).toBe(true);
  });

  it("should return true when items returned", () => {
    const order = {
      security_deposit_collected: true,
      status: "active",
      deposit_balance: 1000,
      items: [
        { return_status: "returned", returned_quantity: 1 } as unknown as OrderItem,
      ],
    } as unknown as Order;

    expect(canRefundDeposit(order)).toBe(true);
  });

  it("should return false when refundable amount is zero", () => {
    const order = {
      security_deposit_collected: true,
      status: "completed",
      deposit_balance: 0,
    } as unknown as Order;

    expect(canRefundDeposit(order, 0)).toBe(false);
  });
});

describe("canStartRental", () => {
  it("should return false for non-scheduled orders", () => {
    const order = { status: "active" } as unknown as Order;
    expect(canStartRental(order)).toBe(false);
  });

  it("should return true for scheduled orders with past start date", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const order = {
      status: "scheduled",
      start_date: pastDate.toISOString(),
      start_datetime: pastDate.toISOString(),
    } as unknown as Order;

    expect(canStartRental(order)).toBe(true);
  });

  it("should return false for scheduled orders with future start date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    const order = {
      status: "scheduled",
      start_date: futureDate.toISOString(),
      start_datetime: futureDate.toISOString(),
    } as unknown as Order;

    expect(canStartRental(order)).toBe(false);
  });

  it("should return false when no start date", () => {
    const order = {
      status: "scheduled",
    } as unknown as Order;

    expect(canStartRental(order)).toBe(false);
  });
});

describe("canEditOrder", () => {
  it("should return false for cancelled orders", () => {
    const order = { status: "cancelled" } as unknown as Order;
    const result = canEditOrder(order);
    expect(result.canEdit).toBe(false);
    expect(result.editMode).toBe(null);
  });

  it("should return false for completed orders", () => {
    const order = { status: "completed" } as unknown as Order;
    const result = canEditOrder(order);
    expect(result.canEdit).toBe(false);
    expect(result.editMode).toBe(null);
  });

  it("should return full edit for future scheduled orders", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    const order = {
      status: "scheduled",
      start_date: futureDate.toISOString(),
      start_datetime: futureDate.toISOString(),
    } as unknown as Order;

    const result = canEditOrder(order);
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("full");
  });

  it("should return billing edit for active orders", () => {
    const order = { status: "active" } as unknown as Order;
    const result = canEditOrder(order);
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("billing");
  });

  it("should return billing edit for pending_return orders", () => {
    const order = { status: "pending_return" } as unknown as Order;
    const result = canEditOrder(order);
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("billing");
  });

  // Super admin override tests
  it("should return full edit for super_admin on cancelled orders", () => {
    const order = { status: "cancelled" } as unknown as Order;
    const result = canEditOrder(order, "super_admin");
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("full");
  });

  it("should return full edit for super_admin on completed orders", () => {
    const order = { status: "completed" } as unknown as Order;
    const result = canEditOrder(order, "super_admin");
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("full");
  });

  it("should return full edit for super_admin on flagged orders", () => {
    const order = { status: "flagged" } as unknown as Order;
    const result = canEditOrder(order, "super_admin");
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("full");
  });

  it("should return full edit for super_admin on active orders", () => {
    const order = { status: "active" } as unknown as Order;
    const result = canEditOrder(order, "super_admin");
    expect(result.canEdit).toBe(true);
    expect(result.editMode).toBe("full");
  });

  it("should not allow admin role to edit completed orders", () => {
    const order = { status: "completed" } as unknown as Order;
    const result = canEditOrder(order, "admin");
    expect(result.canEdit).toBe(false);
    expect(result.editMode).toBe(null);
  });

  it("should not allow staff role to edit cancelled orders", () => {
    const order = { status: "cancelled" } as unknown as Order;
    const result = canEditOrder(order, "staff");
    expect(result.canEdit).toBe(false);
    expect(result.editMode).toBe(null);
  });
});

