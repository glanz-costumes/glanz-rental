/**
 * Team Performance Domain
 *
 * Pure logic for analyzing per-staff sales performance:
 * how many sales each team member generated, the revenue they produced,
 * ranking with a weighted performance score, and comparison against
 * the previous equivalent time period.
 *
 * All functions are pure and framework-free so they can be unit tested
 * without Supabase/React.
 *
 * @module domain/team/team-performance
 */

import { subDays, subWeeks, subMonths } from "date-fns";

/** Weights used for the 0-100 performance score (must add up to 1). */
export const PERFORMANCE_REVENUE_WEIGHT = 0.7;
export const PERFORMANCE_ORDERS_WEIGHT = 0.3;

/** Minimal order shape needed for performance analysis. */
export interface PerformanceOrder {
  staff_id: string | null;
  status: string;
  total_amount: number | null;
  created_at: string;
}

/** Minimal profile shape needed for the team roster. */
export interface PerformanceProfile {
  id: string;
  full_name: string;
  role: string;
  branch_id: string | null;
  is_active?: boolean | null;
}

export interface StaffPerformanceMetrics {
  orders: number;
  revenue: number;
  completed: number;
  cancelled: number;
  avgOrderValue: number;
}

export interface TeamMemberRow {
  staffId: string;
  fullName: string;
  role: string;
  isActive: boolean;
  /** True when this person only appears in order data (no profile found). */
  unassigned: boolean;
  current: StaffPerformanceMetrics;
  /** Null when there is no previous period to compare against (e.g. All Time). */
  previous: StaffPerformanceMetrics | null;
  /** Percentage change vs previous period; null when previous is 0/unavailable. */
  ordersGrowth: number | null;
  revenueGrowth: number | null;
  /** 0-100 weighted score for the CURRENT period. */
  performanceScore: number;
  rank: number;
}

export interface TeamPerformanceSummary {
  orders: number;
  revenue: number;
  avgOrderValue: number;
  /** Members with at least one counted sale in the current period. */
  activeSellers: number;
  totalMembers: number;
  previousOrders: number | null;
  previousRevenue: number | null;
  ordersGrowth: number | null;
  revenueGrowth: number | null;
}

export interface TeamPerformanceResult {
  members: TeamMemberRow[];
  summary: TeamPerformanceSummary;
  hasPreviousPeriod: boolean;
}

export interface AnalysisPeriod {
  start: Date;
  end: Date;
  option: string;
}

export const EMPTY_METRICS: StaffPerformanceMetrics = {
  orders: 0,
  revenue: 0,
  completed: 0,
  cancelled: 0,
  avgOrderValue: 0,
};

/**
 * Cancelled orders never happened as a sale — exclude them from
 * every performance metric.
 */
export function isCountedSale(status: string): boolean {
  return status !== "cancelled";
}

function emptyMetrics(): StaffPerformanceMetrics {
  return { ...EMPTY_METRICS };
}

/**
 * Aggregate a list of orders into per-staff metrics.
 * Cancelled orders are excluded from sales counts; they are only
 * tallied in the `cancelled` bucket for transparency.
 */
export function computeStaffMetrics(
  orders: PerformanceOrder[]
): Map<string, StaffPerformanceMetrics> {
  const byStaff = new Map<string, StaffPerformanceMetrics>();

  for (const order of orders) {
    if (!order.staff_id) continue;

    let metrics = byStaff.get(order.staff_id);
    if (!metrics) {
      metrics = emptyMetrics();
      byStaff.set(order.staff_id, metrics);
    }

    if (!isCountedSale(order.status)) {
      metrics.cancelled += 1;
      continue;
    }

    metrics.orders += 1;
    metrics.revenue += Number(order.total_amount) || 0;
    if (order.status === "completed") metrics.completed += 1;
  }

  for (const metrics of byStaff.values()) {
    metrics.avgOrderValue =
      metrics.orders > 0 ? metrics.revenue / metrics.orders : 0;
  }

  return byStaff;
}

/**
 * Percentage change between two periods. Returns null when the previous
 * value is 0 (growth is undefined) — the UI renders this as "New"/"—".
 */
export function computeGrowth(
  current: number,
  previous: number | null | undefined
): number | null {
  if (previous === null || previous === undefined) return null;
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

/**
 * Previous equivalent period for a selected range.
 *
 * - Today → yesterday
 * - Yesterday → the day before it
 * - This Week → the same week window, one week earlier
 * - This Month → the same month window, one month earlier
 * - Custom → the immediately preceding window of identical length
 * - All Time → null (nothing came before "all time")
 */
export function getPreviousPeriod(
  range: AnalysisPeriod
): { start: Date; end: Date } | null {
  switch (range.option) {
    case "alltime":
    case "clear":
      return null;
    case "today":
      return { start: subDays(range.start, 1), end: subDays(range.end, 1) };
    case "yesterday":
      return { start: subDays(range.start, 1), end: subDays(range.end, 1) };
    case "thisweek":
      return { start: subWeeks(range.start, 1), end: subWeeks(range.end, 1) };
    case "thismonth":
      return { start: subMonths(range.start, 1), end: subMonths(range.end, 1) };
    default: {
      // Custom (and any unknown option): equally sized window ending
      // the instant before the current window started.
      const lengthMs = range.end.getTime() - range.start.getTime();
      const end = new Date(range.start.getTime() - 1);
      const start = new Date(end.getTime() - lengthMs);
      return { start, end };
    }
  }
}

/** True when an order's created_at falls inside [start, end] (inclusive). */
export function orderIsInRange(
  order: PerformanceOrder,
  start: Date,
  end: Date
): boolean {
  const created = new Date(order.created_at).getTime();
  return created >= start.getTime() && created <= end.getTime();
}

/**
 * Weighted performance score on a 0-100 scale:
 * 70% revenue share of the team + 30% order-count share of the team.
 *
 * Share-based scoring keeps the ranking fair regardless of team size
 * or absolute revenue volume, and revenue carries most of the weight
 * because a bigger deal is worth more than many tiny ones.
 */
export function computePerformanceScore(
  memberRevenue: number,
  memberOrders: number,
  teamRevenue: number,
  teamOrders: number
): number {
  if (teamOrders === 0) return 0;
  const revenueShare = teamRevenue > 0 ? memberRevenue / teamRevenue : 0;
  const ordersShare = memberOrders / teamOrders;
  const score =
    (PERFORMANCE_REVENUE_WEIGHT * revenueShare +
      PERFORMANCE_ORDERS_WEIGHT * ordersShare) *
    100;
  return Math.round(score * 10) / 10;
}

function displayProfileFor(
  staffId: string,
  profiles: PerformanceProfile[]
): { fullName: string; role: string; isActive: boolean; unassigned: boolean } {
  const profile = profiles.find((p) => p.id === staffId);
  if (!profile) {
    return {
      fullName: "Unknown member",
      role: "unknown",
      isActive: true,
      unassigned: true,
    };
  }
  return {
    fullName: profile.full_name || "Unnamed",
    role: profile.role,
    isActive: profile.is_active !== false,
    unassigned: false,
  };
}

/**
 * Full team analysis for one branch.
 *
 * The roster is everyone assigned to the branch, PLUS anyone who
 * generated a sale there during either period (e.g. someone who moved
 * branches or a super admin who created orders) so no sale is hidden.
 *
 * Members are ranked by current-period performance score; members with
 * an identical score share the same rank.
 */
export function analyzeTeamPerformance(params: {
  branchId: string;
  profiles: PerformanceProfile[];
  currentOrders: PerformanceOrder[];
  previousOrders: PerformanceOrder[] | null;
}): TeamPerformanceResult {
  const { branchId, profiles, currentOrders, previousOrders } = params;

  const currentMetrics = computeStaffMetrics(currentOrders);
  const previousMetrics = previousOrders
    ? computeStaffMetrics(previousOrders)
    : null;

  const teamRevenue = [...currentMetrics.values()].reduce(
    (sum, m) => sum + m.revenue,
    0
  );
  const teamOrders = [...currentMetrics.values()].reduce(
    (sum, m) => sum + m.orders,
    0
  );

  // Roster: branch-assigned profiles ∪ staff who generated sales.
  const sellerIds = new Set<string>([
    ...currentMetrics.keys(),
    ...(previousMetrics ? [...previousMetrics.keys()] : []),
  ]);
  const rosterIds = new Set<string>(
    profiles.filter((p) => p.branch_id === branchId).map((p) => p.id)
  );
  const memberIds = new Set<string>([...rosterIds, ...sellerIds]);

  const members: TeamMemberRow[] = [...memberIds].map((staffId) => {
    const current = currentMetrics.get(staffId) ?? emptyMetrics();
    const previous = previousMetrics?.get(staffId) ?? null;
    const display = displayProfileFor(staffId, profiles);

    return {
      staffId,
      ...display,
      current,
      previous: previousMetrics ? (previous ?? emptyMetrics()) : null,
      ordersGrowth: previousMetrics
        ? computeGrowth(current.orders, previous?.orders ?? 0)
        : null,
      revenueGrowth: previousMetrics
        ? computeGrowth(current.revenue, previous?.revenue ?? 0)
        : null,
      performanceScore: computePerformanceScore(
        current.revenue,
        current.orders,
        teamRevenue,
        teamOrders
      ),
      rank: 0,
    };
  });

  members.sort((a, b) => {
    if (b.performanceScore !== a.performanceScore) {
      return b.performanceScore - a.performanceScore;
    }
    if (b.current.revenue !== a.current.revenue) {
      return b.current.revenue - a.current.revenue;
    }
    if (b.current.orders !== a.current.orders) {
      return b.current.orders - a.current.orders;
    }
    return a.fullName.localeCompare(b.fullName);
  });

  // Competition ranking: identical scores share a rank.
  let lastScore: number | null = null;
  let lastRank = 0;
  members.forEach((member, index) => {
    if (lastScore !== null && member.performanceScore === lastScore) {
      member.rank = lastRank;
    } else {
      member.rank = index + 1;
      lastRank = member.rank;
      lastScore = member.performanceScore;
    }
  });

  const summary: TeamPerformanceSummary = {
    orders: teamOrders,
    revenue: teamRevenue,
    avgOrderValue: teamOrders > 0 ? teamRevenue / teamOrders : 0,
    activeSellers: [...currentMetrics.values()].filter((m) => m.orders > 0)
      .length,
    totalMembers: members.length,
    previousOrders: previousMetrics
      ? [...previousMetrics.values()].reduce((sum, m) => sum + m.orders, 0)
      : null,
    previousRevenue: previousMetrics
      ? [...previousMetrics.values()].reduce((sum, m) => sum + m.revenue, 0)
      : null,
    ordersGrowth: null,
    revenueGrowth: null,
  };
  summary.ordersGrowth = previousMetrics
    ? computeGrowth(summary.orders, summary.previousOrders)
    : null;
  summary.revenueGrowth = previousMetrics
    ? computeGrowth(summary.revenue, summary.previousRevenue)
    : null;

  return {
    members,
    summary,
    hasPreviousPeriod: previousMetrics !== null,
  };
}
