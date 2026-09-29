/**
 * Team Performance Domain Tests
 *
 * Tests for domain/team/team-performance.ts — per-staff sales metrics,
 * ranking with weighted performance score, previous-period mapping and
 * growth calculations.
 *
 * @module tests/domain/team/team-performance
 */

import { describe, it, expect } from "vitest";
import {
  computeStaffMetrics,
  computeGrowth,
  computePerformanceScore,
  getPreviousPeriod,
  orderIsInRange,
  analyzeTeamPerformance,
  isCountedSale,
  type PerformanceOrder,
  type PerformanceProfile,
} from "@/domain/team";

const order = (overrides: Partial<PerformanceOrder>): PerformanceOrder => ({
  staff_id: "staff-1",
  status: "completed",
  total_amount: 1000,
  created_at: "2026-09-15T10:00:00Z",
  ...overrides,
});

const profile = (overrides: Partial<PerformanceProfile>): PerformanceProfile => ({
  id: "staff-1",
  full_name: "Alice",
  role: "staff",
  branch_id: "branch-1",
  is_active: true,
  ...overrides,
});

const date = (iso: string) => new Date(iso);

describe("isCountedSale", () => {
  it("counts every status except cancelled", () => {
    expect(isCountedSale("completed")).toBe(true);
    expect(isCountedSale("active")).toBe(true);
    expect(isCountedSale("scheduled")).toBe(true);
    expect(isCountedSale("flagged")).toBe(true);
    expect(isCountedSale("cancelled")).toBe(false);
  });
});

describe("computeStaffMetrics", () => {
  it("aggregates orders, revenue and completed per staff member", () => {
    const metrics = computeStaffMetrics([
      order({ staff_id: "a", status: "completed", total_amount: 1000 }),
      order({ staff_id: "a", status: "active", total_amount: 500 }),
      order({ staff_id: "b", status: "completed", total_amount: 2000 }),
    ]);

    const a = metrics.get("a")!;
    expect(a.orders).toBe(2);
    expect(a.revenue).toBe(1500);
    expect(a.completed).toBe(1);
    expect(a.avgOrderValue).toBe(750);

    const b = metrics.get("b")!;
    expect(b.orders).toBe(1);
    expect(b.revenue).toBe(2000);
  });

  it("excludes cancelled orders from sales but tallies them separately", () => {
    const metrics = computeStaffMetrics([
      order({ staff_id: "a", status: "cancelled", total_amount: 999 }),
      order({ staff_id: "a", status: "completed", total_amount: 100 }),
    ]);

    const a = metrics.get("a")!;
    expect(a.orders).toBe(1);
    expect(a.revenue).toBe(100);
    expect(a.cancelled).toBe(1);
  });

  it("ignores orders without a staff_id and tolerates null amounts", () => {
    const metrics = computeStaffMetrics([
      order({ staff_id: null, total_amount: 500 }),
      order({ staff_id: "a", total_amount: null }),
    ]);

    expect(metrics.size).toBe(1);
    expect(metrics.get("a")!.revenue).toBe(0);
    expect(metrics.get("a")!.avgOrderValue).toBe(0);
  });
});

describe("computeGrowth", () => {
  it("computes percentage change", () => {
    expect(computeGrowth(150, 100)).toBe(50);
    expect(computeGrowth(50, 100)).toBe(-50);
    expect(computeGrowth(100, 100)).toBe(0);
  });

  it("returns null when previous is 0 or missing", () => {
    expect(computeGrowth(10, 0)).toBeNull();
    expect(computeGrowth(10, null)).toBeNull();
    expect(computeGrowth(10, undefined)).toBeNull();
  });
});

describe("computePerformanceScore", () => {
  it("gives the whole team's points to a solo seller", () => {
    expect(computePerformanceScore(5000, 5, 5000, 5)).toBe(100);
  });

  it("weights revenue at 70% and orders at 30%", () => {
    // Member has 50% of revenue and 50% of orders → 50 points.
    expect(computePerformanceScore(5000, 5, 10000, 10)).toBe(50);
    // Member has all revenue but half the orders → 70 + 15 = 85.
    expect(computePerformanceScore(10000, 5, 10000, 10)).toBe(85);
  });

  it("returns 0 for an empty team", () => {
    expect(computePerformanceScore(0, 0, 0, 0)).toBe(0);
  });

  it("handles zero team revenue with positive order counts", () => {
    // All orders are ₹0: revenue share is 0, order share decides.
    expect(computePerformanceScore(0, 5, 0, 10)).toBe(15);
  });
});

describe("getPreviousPeriod", () => {
  it("maps today to yesterday", () => {
    const prev = getPreviousPeriod({
      start: date("2026-09-29T00:00:00"),
      end: date("2026-09-29T23:59:59"),
      option: "today",
    })!;
    expect(prev.start.toISOString()).toBe(
      new Date("2026-09-28T00:00:00").toISOString()
    );
    expect(prev.end.toISOString()).toBe(
      new Date("2026-09-28T23:59:59").toISOString()
    );
  });

  it("maps this month to the same window one month earlier", () => {
    const prev = getPreviousPeriod({
      start: date("2026-09-01T00:00:00"),
      end: date("2026-09-29T23:59:59"),
      option: "thismonth",
    })!;
    // Local-time assertions (dates are parsed in the machine's timezone).
    expect(prev.start.getMonth()).toBe(7); // August
    expect(prev.start.getDate()).toBe(1);
    expect(prev.end.getDate()).toBe(29);
  });

  it("maps this week back one week", () => {
    const prev = getPreviousPeriod({
      start: date("2026-09-28T00:00:00"),
      end: date("2026-09-29T23:59:59"),
      option: "thisweek",
    })!;
    expect(prev.start.toISOString()).toBe(
      new Date("2026-09-21T00:00:00").toISOString()
    );
  });

  it("returns null for all time", () => {
    expect(
      getPreviousPeriod({
        start: date("2024-01-01T00:00:00"),
        end: date("2026-09-29T23:59:59"),
        option: "alltime",
      })
    ).toBeNull();
    expect(
      getPreviousPeriod({
        start: date("2024-01-01T00:00:00"),
        end: date("2026-09-29T23:59:59"),
        option: "clear",
      })
    ).toBeNull();
  });

  it("gives custom ranges an equally-sized preceding window", () => {
    const start = date("2026-09-10T00:00:00");
    const end = date("2026-09-19T23:59:59");
    const prev = getPreviousPeriod({ start, end, option: "custom" })!;
    // Window ends the instant before the current one started...
    expect(prev.end.getTime()).toBe(start.getTime() - 1);
    // ...and preserves the exact window length (10 days - 1ms).
    expect(prev.end.getTime() - prev.start.getTime()).toBe(
      end.getTime() - start.getTime()
    );
  });
});

describe("orderIsInRange", () => {
  const start = date("2026-09-01T00:00:00Z");
  const end = date("2026-09-30T23:59:59Z");

  it("includes orders inside the window (inclusive bounds)", () => {
    expect(orderIsInRange(order({ created_at: "2026-09-15T12:00:00Z" }), start, end)).toBe(true);
    expect(orderIsInRange(order({ created_at: "2026-09-01T00:00:00Z" }), start, end)).toBe(true);
  });

  it("excludes orders outside the window", () => {
    expect(orderIsInRange(order({ created_at: "2026-08-31T23:59:59Z" }), start, end)).toBe(false);
    expect(orderIsInRange(order({ created_at: "2026-10-01T00:00:00Z" }), start, end)).toBe(false);
  });
});

describe("analyzeTeamPerformance", () => {
  const profiles = [
    profile({ id: "a", full_name: "Alice", branch_id: "branch-1" }),
    profile({ id: "b", full_name: "Bob", branch_id: "branch-1" }),
    profile({ id: "c", full_name: "Carol", branch_id: "branch-2" }),
  ];

  it("ranks members by weighted score and includes zero-sale branch staff", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [
        order({ staff_id: "a", total_amount: 7500 }),
        order({ staff_id: "a", total_amount: 500 }),
        order({ staff_id: "b", total_amount: 2000 }),
      ],
      previousOrders: [],
    });

    // Roster = branch staff (a, b) ∪ sellers (a, b); Carol is branch-2 only.
    expect(result.members.length).toBe(2);
    const [first, second] = result.members;
    expect(first.staffId).toBe("a");
    expect(first.rank).toBe(1);
    expect(first.performanceScore).toBeGreaterThan(second.performanceScore);
    expect(second.fullName).toBe("Bob");
  });

  it("includes sellers who are not assigned to the branch anymore", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [order({ staff_id: "c", total_amount: 100 })],
      previousOrders: null,
    });

    // Roster = branch-1 staff (a, b) ∪ seller c (assigned to branch-2).
    expect(result.members.length).toBe(3);
    const carol = result.members.find((m) => m.staffId === "c")!;
    expect(carol.fullName).toBe("Carol"); // profile still resolves
    expect(carol.rank).toBe(1); // she is the only seller
  });

  it("shows an Unknown member for sellers with no profile at all", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [order({ staff_id: "ghost", total_amount: 100 })],
      previousOrders: null,
    });

    const ghost = result.members.find((m) => m.staffId === "ghost")!;
    expect(ghost.fullName).toBe("Unknown member");
    expect(ghost.unassigned).toBe(true);
  });

  it("computes growth versus the previous period and shares ranks on ties", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [
        order({ staff_id: "a", total_amount: 1500 }),
        order({ staff_id: "b", total_amount: 1500 }),
      ],
      previousOrders: [
        order({ staff_id: "a", total_amount: 1000 }),
        order({ staff_id: "b", total_amount: 3000 }),
      ],
    });

    const alice = result.members.find((m) => m.staffId === "a")!;
    const bob = result.members.find((m) => m.staffId === "b")!;

    // Identical current stats → identical score → shared rank 1.
    expect(alice.performanceScore).toBe(bob.performanceScore);
    expect(alice.rank).toBe(1);
    expect(bob.rank).toBe(1);

    expect(alice.revenueGrowth).toBe(50); // 1000 → 1500
    expect(bob.revenueGrowth).toBe(-50); // 3000 → 1500
    expect(result.summary.revenueGrowth).toBe(-25); // 4000 → 3000
  });

  it("reports no comparison data when there is no previous period", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [order({ staff_id: "a", total_amount: 100 })],
      previousOrders: null,
    });

    expect(result.hasPreviousPeriod).toBe(false);
    expect(result.summary.previousRevenue).toBeNull();
    expect(result.summary.revenueGrowth).toBeNull();
    expect(result.members[0].revenueGrowth).toBeNull();
    expect(result.members[0].previous).toBeNull();
  });

  it("treats a previous period with zero sales as New, not a crash", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [order({ staff_id: "a", total_amount: 100 })],
      previousOrders: [],
    });

    const alice = result.members.find((m) => m.staffId === "a")!;
    expect(result.hasPreviousPeriod).toBe(true);
    expect(alice.revenueGrowth).toBeNull(); // UI renders "New"
    expect(alice.previous).not.toBeNull();
    expect(alice.previous!.revenue).toBe(0);
  });

  it("summarizes team totals for the current period", () => {
    const result = analyzeTeamPerformance({
      branchId: "branch-1",
      profiles,
      currentOrders: [
        order({ staff_id: "a", total_amount: 1000, status: "completed" }),
        order({ staff_id: "b", total_amount: 500, status: "active" }),
        order({ staff_id: "a", total_amount: 999, status: "cancelled" }),
      ],
      previousOrders: null,
    });

    expect(result.summary.orders).toBe(2); // cancelled excluded
    expect(result.summary.revenue).toBe(1500);
    expect(result.summary.avgOrderValue).toBe(750);
    expect(result.summary.activeSellers).toBe(2);
    expect(result.summary.totalMembers).toBe(2);
  });
});
