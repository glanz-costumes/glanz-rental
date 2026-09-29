import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/utils/logger";
import { startOfDay, endOfDay } from "date-fns";
import type { DateRange } from "@/components/ui/date-range-picker";
import {
  getPreviousPeriod,
  orderIsInRange,
  analyzeTeamPerformance,
  type PerformanceOrder,
  type TeamPerformanceResult,
} from "@/domain/team";
import { useRealtimeSubscription } from "@/lib/hooks/use-realtime-subscription";
import type { User } from "@/lib/types";

/**
 * Team performance analysis for a branch.
 *
 * Fetches one batch of orders covering BOTH the selected period and its
 * previous equivalent period (single round trip), plus the staff roster,
 * then delegates all math to the pure domain layer. Ranking, growth vs
 * the previous period and the weighted performance score come back ready
 * to render.
 */
export function useTeamPerformance(
  branchId: string | null,
  dateRange: DateRange
) {
  const supabase = createClient();

  useRealtimeSubscription("orders", branchId);

  const currentStart = startOfDay(dateRange.start);
  const currentEnd = endOfDay(dateRange.end);
  const isAllTime =
    dateRange.option === "alltime" || dateRange.option === "clear";
  const previousPeriod = getPreviousPeriod(dateRange);
  const fetchStart = previousPeriod
    ? startOfDay(previousPeriod.start)
    : currentStart;

  const currentStartIso = currentStart.toISOString();
  const currentEndIso = currentEnd.toISOString();
  const fetchStartIso = fetchStart.toISOString();

  return useQuery({
    queryKey: [
      "team-performance",
      branchId,
      currentStartIso,
      currentEndIso,
      dateRange.option,
    ],
    queryFn: async (): Promise<TeamPerformanceResult> => {
      if (!branchId) {
        throw new Error("Branch ID is required");
      }

      // One query spanning [previous period start .. current period end].
      // For All Time there is no previous period and no lower bound.
      let ordersQuery = supabase
        .from("orders")
        .select("staff_id, status, total_amount, created_at")
        .eq("branch_id", branchId);

      if (!isAllTime) {
        ordersQuery = ordersQuery
          .gte("created_at", fetchStartIso)
          .lte("created_at", currentEndIso);
      }

      const { data: ordersData, error: ordersError } = await ordersQuery;
      if (ordersError) {
        logger.error("Error fetching orders for team performance", ordersError, {
          context: "useTeamPerformance",
          branchId,
        });
        throw ordersError;
      }

      // Roster + lookup for sellers who are no longer assigned to this
      // branch (RLS limits branch users to their own branch anyway).
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, role, branch_id, is_active");

      if (profilesError) {
        logger.error("Error fetching profiles for team performance", profilesError, {
          context: "useTeamPerformance",
          branchId,
        });
        throw profilesError;
      }

      const allOrders = (ordersData || []) as PerformanceOrder[];

      const currentOrders = isAllTime
        ? allOrders
        : allOrders.filter((o) => orderIsInRange(o, currentStart, currentEnd));
      const previousOrders =
        previousPeriod && !isAllTime
          ? allOrders.filter((o) =>
              orderIsInRange(o, previousPeriod.start, previousPeriod.end)
            )
          : null;

      return analyzeTeamPerformance({
        branchId,
        profiles: (profilesData || []) as User[],
        currentOrders,
        previousOrders,
      });
    },
    enabled: !!branchId,
    staleTime: 30000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: true,
  });
}
