/**
 * Tests for domain/orders/order-rules.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  determineInitialStatus,
  calculateRentalDuration,
  calculateRentalDurationHours,
  isOrderBooking,
  getItemReturnStatus,
  calculateTotalDamageFee,
  hasReturnedItems,
  allItemsReturned,
  hasPartialReturns,
  hasDamageFees,
} from "@/domain/orders";
import type { OrderItem } from "@/lib/types";

describe("determineInitialStatus", () => {
  it("should return active when start time is within next hour", () => {
    const now = new Date();
    const startDate = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
    expect(determineInitialStatus(startDate)).toBe("active");
  });

  it("should return scheduled when start time is after next hour", () => {
    const now = new Date();
    const startDate = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours from now
    expect(determineInitialStatus(startDate)).toBe("scheduled");
  });

  it("should handle string dates", () => {
    const now = new Date();
    const startDate = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    expect(determineInitialStatus(startDate.toISOString())).toBe("scheduled");
  });
});

describe("calculateRentalDuration", () => {
  it("should calculate duration in days", () => {
    const start = new Date("2024-01-01");
    const end = new Date("2024-01-05");
    expect(calculateRentalDuration(start, end)).toBe(4);
  });

  it("should handle string dates", () => {
    const start = "2024-01-01";
    const end = "2024-01-05";
    expect(calculateRentalDuration(start, end)).toBe(4);
  });

  it("should return at least 1 day", () => {
    const start = new Date("2024-01-01T10:00:00");
    const end = new Date("2024-01-01T20:00:00");
    expect(calculateRentalDuration(start, end)).toBe(1);
  });
});

describe("calculateRentalDurationHours", () => {
  it("should calculate duration in hours", () => {
    const start = new Date("2024-01-01T10:00:00");
    const end = new Date("2024-01-01T14:00:00");
    expect(calculateRentalDurationHours(start, end)).toBe(4);
  });

  it("should handle string dates", () => {
    const start = "2024-01-01T10:00:00";
    const end = "2024-01-01T14:00:00";
    expect(calculateRentalDurationHours(start, end)).toBe(4);
  });
});

describe("isOrderBooking", () => {
  it("should return true for future dates", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(isOrderBooking(futureDate)).toBe(true);
  });

  it("should return false for today", () => {
    const today = new Date();
    expect(isOrderBooking(today)).toBe(false);
  });

  it("should return false for past dates", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    expect(isOrderBooking(pastDate)).toBe(false);
  });

  it("should handle string dates", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(isOrderBooking(futureDate.toISOString())).toBe(true);
  });
});

describe("getItemReturnStatus", () => {
  it("should return not_yet_returned for zero quantity", () => {
    expect(getItemReturnStatus(0, 5)).toBe("not_yet_returned");
  });

  it("should return returned for full quantity", () => {
    expect(getItemReturnStatus(5, 5)).toBe("returned");
  });

  it("should return returned for partial quantity", () => {
    expect(getItemReturnStatus(3, 5)).toBe("returned");
  });
});

describe("calculateTotalDamageFee", () => {
  it("should calculate total damage fee", () => {
    const items = [
      { damage_fee: 100 },
      { damage_fee: 200 },
      { damage_fee: 50 },
    ];
    
    expect(calculateTotalDamageFee(items)).toBe(350);
  });

  it("should handle missing damage_fee", () => {
    const items = [
      { damage_fee: 100 },
      {},
      { damage_fee: 50 },
    ];
    
    expect(calculateTotalDamageFee(items)).toBe(150);
  });

  it("should return 0 for empty items", () => {
    expect(calculateTotalDamageFee([])).toBe(0);
  });
});

describe("hasReturnedItems", () => {
  it("should return true when items have returned_quantity", () => {
    const items = [
      { returned_quantity: 1, quantity: 2 },
    ];
    
    expect(hasReturnedItems(items)).toBe(true);
  });

  it("should return true when items have return_status returned", () => {
    const items = [
      { return_status: "returned" },
    ];
    
    expect(hasReturnedItems(items)).toBe(true);
  });

  it("should return false when no items returned", () => {
    const items = [
      { returned_quantity: 0, return_status: "not_yet_returned" },
    ];
    
    expect(hasReturnedItems(items)).toBe(false);
  });

  it("should return false for empty items", () => {
    expect(hasReturnedItems([])).toBe(false);
  });
});

describe("allItemsReturned", () => {
  it("should return true when all items fully returned", () => {
    const items = [
      { returned_quantity: 2, quantity: 2, return_status: "returned" },
      { returned_quantity: 3, quantity: 3, return_status: "returned" },
    ];
    
    expect(allItemsReturned(items)).toBe(true);
  });

  it("should return false when some items not returned", () => {
    const items = [
      { returned_quantity: 2, quantity: 2, return_status: "returned" },
      { returned_quantity: 1, quantity: 3, return_status: "returned" },
    ];
    
    expect(allItemsReturned(items)).toBe(false);
  });

  it("should return false for empty items", () => {
    expect(allItemsReturned([])).toBe(false);
  });
});

describe("hasPartialReturns", () => {
  it("should return true when items partially returned", () => {
    const items = [
      { returned_quantity: 1, quantity: 2 },
    ];
    
    expect(hasPartialReturns(items)).toBe(true);
  });

  it("should return false when all items fully returned", () => {
    const items = [
      { returned_quantity: 2, quantity: 2 },
    ];
    
    expect(hasPartialReturns(items)).toBe(false);
  });

  it("should return false when no items returned", () => {
    const items = [
      { returned_quantity: 0, quantity: 2 },
    ];
    
    expect(hasPartialReturns(items)).toBe(false);
  });

  it("should return false for empty items", () => {
    expect(hasPartialReturns([])).toBe(false);
  });
});

describe("hasDamageFees", () => {
  it("should return true when items have damage fees", () => {
    const items = [
      { damage_fee: 100 },
    ];
    
    expect(hasDamageFees(items)).toBe(true);
  });

  it("should return false when no damage fees", () => {
    const items = [
      { damage_fee: 0 },
      {},
    ];
    
    expect(hasDamageFees(items)).toBe(false);
  });

  it("should return false for empty items", () => {
    expect(hasDamageFees([])).toBe(false);
  });
});

