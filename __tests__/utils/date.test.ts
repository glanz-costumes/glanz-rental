/**
 * Tests for lib/utils/date.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import {
  formatDate,
  formatDateTime,
  calculateDays,
  isOverdue,
  getOrderStatus,
  formatCurrency,
  formatCurrencyCompact,
  isOrderLate,
  isBooking,
} from "@/lib/utils/date";

describe("formatDate", () => {
  it("should format date with default format", () => {
    const date = new Date("2024-01-15");
    const result = formatDate(date.toISOString());
    expect(result).toContain("2024");
    expect(result).toContain("Jan");
  });

  it("should format date with custom format", () => {
    const date = new Date("2024-01-15");
    const result = formatDate(date.toISOString(), "yyyy-MM-dd");
    expect(result).toBe("2024-01-15");
  });
});

describe("formatDateTime", () => {
  it("should format date with time", () => {
    const date = new Date("2024-01-15T10:30:00");
    const result = formatDateTime(date.toISOString(), true);
    expect(result).toContain("2024");
    expect(result).toContain("10:30");
  });

  it("should format date without time", () => {
    const date = new Date("2024-01-15T10:30:00");
    const result = formatDateTime(date.toISOString(), false);
    expect(result).not.toContain("10:30");
  });
});

describe("calculateDays", () => {
  it("should calculate days between dates", () => {
    const start = new Date("2024-01-01");
    const end = new Date("2024-01-05");
    const result = calculateDays(start.toISOString(), end.toISOString());
    expect(result).toBe(5); // Inclusive
  });
});

describe("isOverdue", () => {
  it("should return true for past end date", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    expect(isOverdue(pastDate.toISOString())).toBe(true);
  });

  it("should return false for future end date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(isOverdue(futureDate.toISOString())).toBe(false);
  });
});

describe("getOrderStatus", () => {
  it("should return completed for completed status", () => {
    const result = getOrderStatus("2024-01-01", "2024-01-05", "completed");
    expect(result).toBe("completed");
  });

  it("should return pending_return for past end date", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    const result = getOrderStatus("2024-01-01", pastDate.toISOString().split("T")[0], "active");
    expect(result).toBe("pending_return");
  });

  it("should return active for current date range", () => {
    const today = new Date();
    const startDate = today.toISOString().split("T")[0];
    const endDate = new Date(today.getTime() + 86400000).toISOString().split("T")[0];
    const result = getOrderStatus(startDate, endDate, "active");
    expect(result).toBe("active");
  });
});

describe("formatCurrency", () => {
  it("should format currency with rupee symbol", () => {
    const result = formatCurrency(1000);
    expect(result).toContain("₹");
    expect(result).toContain("1,000");
  });

  it("should handle null/undefined", () => {
    expect(formatCurrency(null)).toBe("₹0.00");
    expect(formatCurrency(undefined)).toBe("₹0.00");
  });

  it("should format decimal amounts", () => {
    const result = formatCurrency(1234.56);
    expect(result).toContain("1,234.56");
  });
});

describe("formatCurrencyCompact", () => {
  it("should format thousands as K", () => {
    const result = formatCurrencyCompact(5000);
    expect(result).toContain("K");
  });

  it("should format lakhs as L", () => {
    const result = formatCurrencyCompact(150000);
    expect(result).toContain("L");
  });

  it("should format crores as Cr", () => {
    const result = formatCurrencyCompact(25000000);
    expect(result).toContain("Cr");
  });

  it("should handle zero", () => {
    expect(formatCurrencyCompact(0)).toBe("₹0");
  });

  it("should handle null/undefined", () => {
    expect(formatCurrencyCompact(null)).toBe("₹0");
    expect(formatCurrencyCompact(undefined)).toBe("₹0");
  });
});

describe("isOrderLate", () => {
  it("should return true for past end date", () => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    expect(isOrderLate(pastDate.toISOString())).toBe(true);
  });

  it("should return false for future end date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(isOrderLate(futureDate.toISOString())).toBe(false);
  });
});

describe("isBooking", () => {
  it("should return true for future start date", () => {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 1);
    expect(isBooking(futureDate.toISOString())).toBe(true);
  });

  it("should return false for today or past start date", () => {
    const today = new Date();
    expect(isBooking(today.toISOString())).toBe(false);
    
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);
    expect(isBooking(pastDate.toISOString())).toBe(false);
  });
});

