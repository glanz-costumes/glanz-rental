"use client";

// Force dynamic for realtime (as per requirements)
export const dynamic = 'force-dynamic';

import { useState, useMemo, useCallback, useRef, useEffect, useTransition, startTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Package,
  Play,
  AlertTriangle,
  RefreshCw,
  ArrowLeftCircle,
  Phone,
  Eye,
  Edit,
  Check,
  Download,
  Plus,
  Calendar,
  List,
  PlayCircle,
  CheckCircle,
  X,
  Search,
  Sparkles,
  Zap,
  TrendingUp,
  ArrowRight,
  ArrowDownUp,
  ChevronDown,
  Trash2,
} from "lucide-react";
import { useUserStore } from "@/lib/stores/useUserStore";
import { useOrders, useOrdersInfinite, useUpdateOrderStatus, useStartRental, useDeleteOrder } from "@/lib/queries/orders";
import { useToast } from "@/components/ui/toast";
import { logger } from "@/lib/utils/logger";
import { handleApiError } from "@/lib/utils/error-handler";
import { useRealtimeSubscription } from "@/lib/hooks/use-realtime-subscription";
import { Button } from "@/components/ui/button";
import { StandardButton } from "@/components/shared/standard-button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DateRangePicker, type DateRange } from "@/components/ui/date-range-picker";
import { Tooltip } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/lib/hooks/use-debounce";
import { Pagination } from "@/components/shared";
import { getOrderStatus, isBooking } from "@/lib/utils/date";
import { differenceInHours, differenceInDays, differenceInMinutes, format, startOfToday, endOfToday, subDays, startOfWeek, startOfMonth, subMonths, startOfDay, endOfDay } from "date-fns";
import { OrderCard } from "@/components/orders/order-card";
import type { Order, OrderItem } from "@/lib/types";
import { canCancelOrder, getOrderCategory, formatCurrency, isOrderLate } from "@/domain/orders";
import { useQueryClient } from "@tanstack/react-query";
import { MobileSidebar } from "@/components/layout/mobile-sidebar";
import { Menu } from "lucide-react";
import { OrderHeader } from "@/components/orders/order-header";
import { OrderTableRow } from "@/components/orders/order-table-row";
import { OrderEmptyState } from "@/components/orders/order-empty-state";
import { OrderErrorState } from "@/components/orders/order-error-state";

export default function OrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useUserStore();
  const { showToast } = useToast();
  const updateStatusMutation = useUpdateOrderStatus();
  const startRentalMutation = useStartRental();
  const deleteMutation = useDeleteOrder();
  const queryClient = useQueryClient();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [deleteOrderId, setDeleteOrderId] = useState<string | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Subscribe to both orders and order_items for real-time updates
  useRealtimeSubscription("orders", user?.branch_id || null);
  useRealtimeSubscription("order_items", user?.branch_id || null);

  // Initialize activeTab from URL parameter if present
  const statusFromUrl = searchParams.get("status");
  const dateOptionFromUrl = searchParams.get("dateOption");
  const sortFromUrl = searchParams.get("sort");

  const getInitialTab = (): "all" | "scheduled" | "ongoing" | "late" | "returned" | "partially_returned" | "flagged" | "cancelled" => {
    if (statusFromUrl === "scheduled") return "scheduled";
    if (statusFromUrl === "active") return "ongoing";
    if (statusFromUrl === "late") return "late";
    if (statusFromUrl === "completed") return "returned";
    if (statusFromUrl === "partially_returned") return "partially_returned";
    if (statusFromUrl === "flagged") return "flagged"; // ✅ FIX: Handle "flagged" status from URL
    if (statusFromUrl === "cancelled") return "cancelled";
    return "all";
  };

  // Function to get initial date range based on URL parameter
  const getInitialDateRange = (): DateRange => {
    if (dateOptionFromUrl === "today") {
      return {
        start: startOfToday(),
        end: endOfToday(),
        option: "today",
      };
    }
    if (dateOptionFromUrl === "yesterday") {
      const yesterday = subDays(startOfToday(), 1);
      return {
        start: startOfDay(yesterday),
        end: endOfDay(yesterday),
        option: "yesterday",
      };
    }
    if (dateOptionFromUrl === "thisweek") {
      return {
        start: startOfWeek(new Date(), { weekStartsOn: 1 }),
        end: endOfToday(),
        option: "thisweek",
      };
    }
    if (dateOptionFromUrl === "thismonth") {
      return {
        start: startOfMonth(new Date()),
        end: endOfToday(),
        option: "thismonth",
      };
    }
    if (dateOptionFromUrl === "custom") {
      // For custom, we'd need start/end dates in URL, but for now default to last 7 days
      return {
        start: startOfDay(subDays(startOfToday(), 6)),
        end: endOfToday(),
        option: "custom",
      };
    }
    if (dateOptionFromUrl === "alltime") {
      return {
        start: subDays(startOfToday(), 365 * 2),
        end: endOfToday(),
        option: "alltime",
      };
    }
    // Default to "All Time" if no date option specified
    return {
      start: subDays(startOfToday(), 365 * 2), // 2 years ago
      end: endOfToday(),
      option: "alltime",
    };
  };

  // State with useTransition for smooth, non-blocking tab changes
  const [activeTab, setActiveTab] = useState<"all" | "scheduled" | "ongoing" | "late" | "returned" | "partially_returned" | "flagged" | "cancelled">(getInitialTab());
  const [isPending, startTransition] = useTransition();

  // Sort order for client-side filtered tabs ("oldest" = old to latest, so old late orders surface first)
  // Only applies to tabs where ALL pages are auto-loaded client-side; server-paginated tabs keep server order
  const sortableTabs = ["all", "ongoing", "late", "partially_returned", "flagged"];
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">(sortFromUrl === "oldest" ? "oldest" : "latest");

  // Sync sort order when URL parameter changes (e.g. browser back/forward)
  useEffect(() => {
    const urlSort = sortFromUrl === "oldest" ? "oldest" : "latest";
    if (urlSort !== sortOrder) {
      setSortOrder(urlSort);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sortFromUrl]);

  // Handle sort change - update both state and URL
  const handleSortChange = useCallback((value: "latest" | "oldest") => {
    setSortOrder(value);

    requestAnimationFrame(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === "oldest") {
        params.set("sort", "oldest");
      } else {
        params.delete("sort");
      }
      router.replace(`/orders?${params.toString()}`, { scroll: false });
    });
  }, [router, searchParams]);

  // Determine effective branch ID for query:
  // - Super Admin: Use selected branch_id (when branch is switched, show only that branch's data)
  // - Branch User: Use their assigned branch_id
  // - If no branch_id, use null (will show all branches for super admin, or nothing for branch users)
  const effectiveBranchId = user?.branch_id || null;



  // Track if tab change is from user interaction (not URL sync)
  const isUserTabChangeRef = useRef(false);

  // Store previous orders data to prevent flickering during refetch
  const previousOrdersRef = useRef<any[]>([]);

  // Update tab when URL parameter changes (only if not from user interaction)
  useEffect(() => {
    // Skip if this is a user-initiated tab change
    if (isUserTabChangeRef.current) {
      isUserTabChangeRef.current = false;
      return;
    }

    const newTab = getInitialTab();
    if (newTab !== activeTab) {
      // Use transition for smooth URL sync updates
      startTransition(() => {
        setActiveTab(newTab);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFromUrl, startTransition]); // ✅ FIX Bug 1: Only depend on statusFromUrl, not activeTab (prevents infinite loop)

  // Handle tab change - update both state and URL with instant visual feedback
  const handleTabChange = useCallback((value: string) => {
    const tabValue = value as typeof activeTab;

    // Mark as user-initiated change
    isUserTabChangeRef.current = true;

    // Instant state update for immediate visual feedback (< 1ms)
    setActiveTab(tabValue);

    // Map tab value to URL status parameter
    let urlStatus: string | null = null;
    if (tabValue === "scheduled") urlStatus = "scheduled";
    else if (tabValue === "ongoing") urlStatus = "active";
    else if (tabValue === "late") urlStatus = "late";
    else if (tabValue === "returned") urlStatus = "completed";
    else if (tabValue === "partially_returned") urlStatus = "partially_returned";
    else if (tabValue === "flagged") urlStatus = "flagged";
    else if (tabValue === "cancelled") urlStatus = "cancelled";
    // "all" means no status parameter

    // Update URL asynchronously (non-blocking) using requestAnimationFrame for smoothness
    requestAnimationFrame(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (urlStatus) {
        params.set("status", urlStatus);
      } else {
        params.delete("status");
      }

      // Use replace to avoid adding to history stack
      router.replace(`/orders?${params.toString()}`, { scroll: false });
    });
  }, [router, searchParams]);

  // Handle date range change - update both state and URL
  const handleDateRangeChange = useCallback((newRange: DateRange) => {
    // Instant state update for immediate visual feedback
    setDateRange(newRange);

    // Update URL asynchronously (non-blocking) using requestAnimationFrame for smoothness
    requestAnimationFrame(() => {
      const params = new URLSearchParams(searchParams.toString());

      // Add dateOption parameter if not "All Time" or "Clear"
      if (newRange.option && newRange.option !== "alltime" && newRange.option !== "clear") {
        params.set("dateOption", newRange.option);
      } else {
        // Remove parameter for "All Time" (cleaner URLs)
        params.delete("dateOption");
      }

      // Use replace to avoid adding to history stack
      router.replace(`/orders?${params.toString()}`, { scroll: false });
    });
  }, [router, searchParams]);


  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  // Debounce: 300ms as per requirements for search/filters
  const debouncedSearch = useDebounce(searchQuery, 300);

  // Keyboard shortcut: Cmd/Ctrl + K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
  const [dateRange, setDateRange] = useState<DateRange>(getInitialDateRange());

  // Update dateRange when URL parameter changes
  useEffect(() => {
    const newDateRange = getInitialDateRange();
    // Only update if the option actually changed to avoid unnecessary re-renders
    if (newDateRange.option !== dateRange.option ||
      newDateRange.start.getTime() !== dateRange.start.getTime() ||
      newDateRange.end.getTime() !== dateRange.end.getTime()) {
      setDateRange(newDateRange);
    }
  }, [dateOptionFromUrl, dateRange.option, dateRange.start, dateRange.end]); // Include dependencies
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedOrders, setSelectedOrders] = useState<Set<string>>(new Set());
  const pageSize = 25; // ✅ FIX: Change from 20 to 25 orders per page

  // Map tab to filter status
  // FIX: For tabs that need client-side filtering (scheduled, late, ongoing, partially_returned, flagged),
  // we fetch "all" and filter client-side because getOrderCategory determines category based on
  // item-level data (returned_quantity, damage_fee) which isn't available in server-side status filter
  const statusFilter = useMemo(() => {
    if (activeTab === "all") return "all";
    if (activeTab === "scheduled") return "scheduled"; // Use server-side filtering for scheduled
    if (activeTab === "ongoing") return "all"; // Filter client-side (active orders, but some might be late)
    if (activeTab === "late") return "all"; // Filter client-side (late orders can have "active" or "pending_return" status)
    if (activeTab === "returned") return "completed"; // Use server-side filtering for completed
    if (activeTab === "partially_returned") return "all"; // ✅ FIX: Fetch all to detect partial returns from items (status might be "active")
    if (activeTab === "flagged") return "all"; // ✅ FIX: Fetch all to detect flagged from items (status might be "active" or "completed")
    if (activeTab === "cancelled") return "cancelled"; // Use server-side filtering for cancelled
    return "all";
  }, [activeTab]);

  // Use infinite query for optimized performance (RPC + virtualization)
  // This query is filtered by statusFilter for display
  const {
    data: infiniteData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
  } = useOrdersInfinite(
    effectiveBranchId,
    {
      status: statusFilter,
      dateRange: {
        ...dateRange,
        option: dateRange.option, // Pass the option to the query
      },
      // Search is client-side only for better performance
    }
  );

  // Separate query to ALWAYS fetch ALL orders for stats calculation (unfiltered)
  // This ensures stats are consistent regardless of active tab
  // ✅ FIX: Auto-load all pages for client-side filtering (ongoing, late tabs)
  const {
    data: allOrdersForStatsData,
    isFetching: isFetchingStatsData,
    fetchNextPage: fetchNextStatsPage,
    hasNextPage: hasNextStatsPage,
    isFetchingNextPage: isFetchingNextStatsPage,
  } = useOrdersInfinite(
    effectiveBranchId,
    {
      status: "all", // Always fetch all orders for stats
      dateRange: {
        ...dateRange,
        option: dateRange.option,
      },
    }
  );

  // ✅ FIX: Automatically load all pages for stats query (needed for client-side filtering)
  useEffect(() => {
    if (hasNextStatsPage && !isFetchingNextStatsPage && !isFetchingStatsData) {
      fetchNextStatsPage();
    }
  }, [hasNextStatsPage, isFetchingNextStatsPage, isFetchingStatsData, fetchNextStatsPage]);

  // ✅ FIX: Load next page when user navigates to a page that hasn't been loaded yet
  useEffect(() => {
    if (infiniteData?.pages) {
      const pagesLoaded = infiniteData.pages.length;
      const pageNeeded = currentPage - 1; // pageParam is 0-indexed, currentPage is 1-indexed
      
      // If we need more pages and they're available, fetch them
      if (pageNeeded >= pagesLoaded && hasNextPage && !isFetchingNextPage && !isLoading) {
        fetchNextPage();
      }
    }
  }, [currentPage, infiniteData, hasNextPage, isFetchingNextPage, isLoading, fetchNextPage]);

  // Track previous status filter to detect changes and prevent stale data
  const prevStatusFilterRef = useRef<string>(statusFilter);
  const statusFilterJustChanged = prevStatusFilterRef.current !== statusFilter;

  // Update the ref after detecting change
  useEffect(() => {
    prevStatusFilterRef.current = statusFilter;
  }, [statusFilter]);

  // Flatten infinite query pages for display (filtered by statusFilter)
  // Deduplicate orders by ID to prevent showing the same order multiple times
  // CRITICAL: Return empty array if status filter just changed to prevent stale data
  const allOrdersFromServer = useMemo(() => {
    // If the status filter just changed, return empty to avoid showing stale data
    // The query will refetch and this will update with correct data
    if (statusFilterJustChanged && !isLoading) {
      // The filter changed but loading hasn't started yet - return empty
      return [];
    }

    const orders = infiniteData?.pages.flatMap((page) => page.data) || [];

    // FIX: Immediately filter by statusFilter when it's not "all" to prevent wrong orders from entering the pipeline
    let filteredOrders = orders;
    if (statusFilter !== "all") {
      filteredOrders = orders.filter((order) => {
        const orderStatus = String(order.status || "").toLowerCase().trim();
        return orderStatus === statusFilter.toLowerCase().trim();
      });
    }

    // Deduplicate by order ID
    const seen = new Set<string>();
    return filteredOrders.filter((order) => {
      if (!order.id) return false;
      if (seen.has(order.id)) return false;
      seen.add(order.id);
      return true;
    });
  }, [infiniteData, statusFilterJustChanged, isLoading, statusFilter]); // FIX: Add statusFilter to dependencies

  // Flatten ALL orders for stats calculation (unfiltered - always "all" status)
  const allOrdersForStats = useMemo(() => {
    return allOrdersForStatsData?.pages.flatMap((page) => page.data) || [];
  }, [allOrdersForStatsData]);

  // ✅ FIX: Refetch queries when branch_id becomes available (after auto-selection)
  // Use a ref to track if we've already refetched for this branch_id to prevent loops
  const lastBranchIdRef = useRef<string | null>(null);
  useEffect(() => {
    // Refetch when branch_id changes (for super admin branch switching)
    if (effectiveBranchId !== lastBranchIdRef.current) {
      lastBranchIdRef.current = effectiveBranchId;
      // ✅ FIX: Refetch queries with the new branch_id to show only that branch's data
      queryClient.refetchQueries({ queryKey: ["orders-infinite", effectiveBranchId] });
      queryClient.refetchQueries({ queryKey: ["orders", effectiveBranchId] });
      queryClient.refetchQueries({ queryKey: ["orders-stats", effectiveBranchId] });
    }
  }, [effectiveBranchId, queryClient]);

  // Use domain layer function for cancellation check
  const checkCanCancelOrder = useCallback((order: Order): boolean => {
    return canCancelOrder(order);
  }, []);

  // Use domain layer function for category calculation
  // CRITICAL: This function is ONLY used for client-side filtered tabs (ongoing, late)
  // For server-filtered tabs (returned, cancelled, partially_returned, flagged, scheduled),
  // we trust the database status directly and don't use this function
  const getOrderCategoryMemo = useCallback((order: Order): "scheduled" | "ongoing" | "late" | "returned" | "cancelled" | "partially_returned" | "flagged" => {
    return getOrderCategory(order);
  }, []);

  // Pre-compute and cache order categories for instant filtering (calculated once per order load)
  // This eliminates recalculating categories on every filter change - < 1ms lookup vs 10-50ms calculation
  // CRITICAL: Use allOrdersForStats (unfiltered) to ensure cache includes ALL orders for accurate stats
  // getOrderCategory is a stable callback, so we don't need it in dependencies
  const orderCategoriesCache = useMemo(() => {
    const cache = new Map<string, "scheduled" | "ongoing" | "late" | "returned" | "cancelled" | "partially_returned" | "flagged">();
    // Use allOrdersForStats to ensure cache includes all orders, not just filtered ones
    for (let i = 0; i < allOrdersForStats.length; i++) {
      const order = allOrdersForStats[i];
      if (order.id) {
        cache.set(order.id, getOrderCategoryMemo(order));
      }
    }
    return cache;
  }, [allOrdersForStats, getOrderCategoryMemo]); // Use allOrdersForStats for complete cache

  // ✅ FIX: Sort orders old-to-latest. For the Late tab the sort key is the overdue end date
  // (earliest end date = overdue the longest, so the oldest late orders come first);
  // for other tabs it's the creation date. "latest" keeps the server order (created_at desc).
  const sortOldestFirst = useCallback((list: Order[]): Order[] => {
    const getSortTimestamp = (order: Order): number => {
      const field = activeTab === "late" ? (order.end_datetime || order.end_date) : order.created_at;
      const t = field ? new Date(field).getTime() : 0;
      return Number.isNaN(t) ? 0 : t;
    };
    return [...list].sort((a, b) => getSortTimestamp(a) - getSortTimestamp(b));
  }, [activeTab]);

  // ✅ FIX: Get total count - for client-side filtered tabs, use filtered count from allOrdersForStats
  const totalCount = useMemo(() => {
    const clientSideFilteredTabs = ["ongoing", "late"];
    
    if (clientSideFilteredTabs.includes(activeTab)) {
      // For client-side filtered tabs, calculate count from allOrdersForStats
      if (!allOrdersForStats.length) return 0;
      
      // Filter to get the actual count for this tab
      let count = 0;
      for (let i = 0; i < allOrdersForStats.length; i++) {
        const order = allOrdersForStats[i];
        const category = order.id
          ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
          : getOrderCategory(order);
        if (category === activeTab) {
          count++;
        }
      }
      return count;
    } else {
      // For server-side filtered tabs, use server count
      if (infiniteData?.pages && infiniteData.pages.length > 0) {
        return infiniteData.pages[0].count || 0;
      }
      return 0;
    }
  }, [infiniteData, allOrdersForStats, activeTab, orderCategoriesCache]);

  // ✅ FIX: Calculate total pages based on server count
  const totalPages = useMemo(() => {
    return Math.ceil(totalCount / pageSize);
  }, [totalCount, pageSize]);

  // Ultra-fast single-pass filtering: Combine search + tab filtering in one loop
  // Uses pre-computed category cache for instant filtering (< 1ms for 1000 orders)
  // FIX: Use allOrdersForStats when statusFilter is "all" to ensure we have all orders for client-side filtering
  // This prevents the delay where clicking a tab first shows all orders, then filters on second click
  const orders = useMemo(() => {
    // CRITICAL: For tabs with server-side filtering, ONLY use server-filtered data
    // For tabs with client-side filtering, use allOrdersForStats
    let ordersToFilter: typeof allOrdersFromServer;

    // Tabs that use server-side filtering (statusFilter !== "all")
    // ✅ FIX: partially_returned and flagged now use client-side filtering to detect from items
    const serverFilteredTabs = ["returned", "cancelled", "scheduled"];
    const clientSideFilteredTabs = ["all", "ongoing", "late", "partially_returned", "flagged"];

    if (serverFilteredTabs.includes(activeTab)) {
      // Force use of server-filtered data only (never use allOrdersForStats which contains ALL orders)
      ordersToFilter = allOrdersFromServer;

      // CRITICAL: ALWAYS filter by expectedStatus for server-filtered tabs
      // FIX: Remove conditional check - always filter to ensure only correct orders are shown
      if (ordersToFilter.length > 0) {
        const expectedStatus = activeTab === "returned" ? "completed" :
          activeTab === "cancelled" ? "cancelled" :
            activeTab === "scheduled" ? "scheduled" : null;

        if (expectedStatus) {
          // FIX: ALWAYS filter by expectedStatus, not conditionally
          // Check for wrong status orders first for logging, but always filter
          const wrongStatusOrders = ordersToFilter.filter((order) => {
            const orderStatus = String(order.status || "").toLowerCase().trim();
            return orderStatus !== expectedStatus;
          });

          if (wrongStatusOrders.length > 0) {
            // Data is corrupted - log details
            logger.error(
              `CRITICAL ERROR: "${activeTab}" tab contains ${wrongStatusOrders.length} orders with wrong status`,
              undefined,
              {
                context: "OrdersPage",
                activeTab,
                expectedStatus,
                wrongOrders: wrongStatusOrders.map(o => ({ id: o.id, status: o.status, invoice: o.invoice_number })),
              }
            );

            // Clear corrupted cache
            previousOrdersRef.current = [];
          }

          // FIX: ALWAYS filter by expectedStatus (not conditional)
          ordersToFilter = ordersToFilter.filter((order) => {
            const orderStatus = String(order.status || "").toLowerCase().trim();
            return orderStatus === expectedStatus;
          });
        }
      }

      // CRITICAL: Never use previousOrdersRef for server-filtered tabs
      // Clear it immediately to prevent contamination
      if (previousOrdersRef.current.length > 0) {
        previousOrdersRef.current = [];
      }

      // If server data is empty and we're loading, return empty array (don't use stale data)
      if (!ordersToFilter.length && isLoading) {
        return [];
      }
    } else {
      // For client-side filtered tabs, use appropriate data source
      ordersToFilter = statusFilter === "all" ? allOrdersForStats : allOrdersFromServer;

      // Only use previous data for client-side filtered tabs
      if (!ordersToFilter.length && (isLoading || isFetchingStatsData) && previousOrdersRef.current.length > 0) {
        if (clientSideFilteredTabs.includes(activeTab)) {
          ordersToFilter = previousOrdersRef.current;
        }
      }
    }

    // CRITICAL: Only cache data for client-side filtered tabs
    // Never cache data for server-filtered tabs to prevent cross-contamination
    if (ordersToFilter.length > 0) {
      if (clientSideFilteredTabs.includes(activeTab)) {
        previousOrdersRef.current = ordersToFilter;
      } else {
        // Clear cache for server-filtered tabs
        previousOrdersRef.current = [];
      }
    } else {
      // Clear cache if no data
      if (serverFilteredTabs.includes(activeTab)) {
        previousOrdersRef.current = [];
      }
    }

    if (!ordersToFilter.length) return [];

    const searchLower = debouncedSearch.trim().toLowerCase();
    const hasSearch = searchLower.length > 0;
    const isAllTab = activeTab === "all";

    // Single-pass filtering for maximum performance
    // Also deduplicate by order ID to prevent duplicates
    const result: typeof ordersToFilter = [];
    const seenOrderIds = new Set<string>();

    for (let i = 0; i < ordersToFilter.length; i++) {
      const order = ordersToFilter[i];

      // Skip if order is invalid or duplicate
      if (!order || !order.id) continue;
      if (seenOrderIds.has(order.id)) continue;
      seenOrderIds.add(order.id);

      // Search filter (client-side for comprehensive search)
      if (hasSearch) {
        const invoice = order.invoice_number?.toLowerCase() || "";
        const name = order.customer?.name?.toLowerCase() || "";
        const phone = order.customer?.phone?.toLowerCase() || "";
        const customerNumber = order.customer?.customer_number?.toLowerCase() || "";

        if (!invoice.includes(searchLower) &&
          !name.includes(searchLower) &&
          !phone.includes(searchLower) &&
          !customerNumber.includes(searchLower)) {
          continue;
        }
      }

      // Tab filter (if not "all") - strict status validation for each tab
      if (!isAllTab) {
        const orderStatus = String(order.status || "").toLowerCase().trim();

        // CRITICAL: Strict status-based filtering for server-filtered tabs
        // This is a DOUBLE-CHECK to ensure no wrong orders slip through
        if (activeTab === "returned") {
          // ONLY show orders with exactly "completed" status
          // Reject ALL other statuses including cancelled, active, partially_returned, etc.
          if (!order || !order.id || orderStatus !== "completed") {
            logger.warn("Filtering out order with wrong status from returned tab", {
              context: "OrdersPage",
              orderId: order?.id,
              invoiceNumber: order?.invoice_number,
              orderStatus: order?.status,
              expectedStatus: "completed",
            });
            continue;
          }
        } else if (activeTab === "cancelled") {
          // ONLY show orders with exactly "cancelled" status
          if (!order || !order.id || orderStatus !== "cancelled") {
            continue;
          }
        } else if (activeTab === "partially_returned") {
          // ✅ FIX: Show orders with partial returns, not just status "partially_returned"
          // Use getOrderCategory to detect partial returns from items
          const category = order.id
            ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
            : getOrderCategory(order);
          
          // Show if category is "partially_returned" OR status is "partially_returned"
          if (!order || !order.id || (category !== "partially_returned" && orderStatus !== "partially_returned")) {
            continue;
          }
        } else if (activeTab === "flagged") {
          // ✅ FIX: Use getOrderCategory to determine if order should be flagged
          // This ensures orders with damage/partial returns show in flagged tab
          // even if database status is "active" or "completed"
          const category = order.id
            ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
            : getOrderCategory(order);

          if (!order || !order.id || category !== "flagged") {
            continue;
          }
        } else if (activeTab === "scheduled") {
          // ONLY show orders with exactly "scheduled" status
          if (!order || !order.id || orderStatus !== "scheduled") {
            continue;
          }
        } else {
          // For other tabs (ongoing, late), use client-side category filtering
          // These tabs need category logic because status alone doesn't determine the category
          const category = order.id
            ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
            : getOrderCategory(order);
          if (category !== activeTab) {
            continue;
          }
        }
      }

      result.push(order);
    }

    // ✅ Sort: "oldest" = old to latest (most overdue first on the Late tab); "latest" keeps server order
    if (sortOrder === "oldest" && clientSideFilteredTabs.includes(activeTab)) {
      return sortOldestFirst(result);
    }
    return result;
  }, [allOrdersFromServer, allOrdersForStats, statusFilter, activeTab, debouncedSearch, orderCategoriesCache, isLoading, isFetchingStatsData, sortOrder, sortOldestFirst]); // Include loading states

  // ✅ FIX: Use server-side pagination - get orders for current page from loaded pages
  // For client-side filtered tabs (ongoing, late, partially_returned, flagged), use allOrdersForStats which has all pages loaded
  const paginatedOrders = useMemo(() => {
    const clientSideFilteredTabs = ["ongoing", "late", "partially_returned", "flagged"];
    const serverFilteredTabs = ["returned", "cancelled", "scheduled"];
    
    // For client-side filtered tabs, use allOrdersForStats (which should have all pages loaded)
    if (clientSideFilteredTabs.includes(activeTab)) {
      if (!allOrdersForStats.length) {
        return [];
      }

      // Apply client-side filtering
      let filteredOrders = allOrdersForStats.filter((order) => {
        const category = order.id
          ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
          : getOrderCategory(order);
        return category === activeTab;
      });

      // Apply search filter if exists
      if (debouncedSearch.trim()) {
        const searchLower = debouncedSearch.trim().toLowerCase();
        filteredOrders = filteredOrders.filter((order) => {
          const invoice = order.invoice_number?.toLowerCase() || "";
          const name = order.customer?.name?.toLowerCase() || "";
          const phone = order.customer?.phone?.toLowerCase() || "";
          const customerNumber = order.customer?.customer_number?.toLowerCase() || "";
          return invoice.includes(searchLower) ||
                 name.includes(searchLower) ||
                 phone.includes(searchLower) ||
                 customerNumber.includes(searchLower);
        });
      }

      // ✅ Sort: "oldest" = old to latest (most overdue first on the Late tab); "latest" keeps server order
      if (sortOrder === "oldest") {
        filteredOrders = sortOldestFirst(filteredOrders);
      }

      // Calculate pagination - show 25 orders per page
      const start = (currentPage - 1) * pageSize;
      const end = start + pageSize;

      return filteredOrders.slice(start, end);
    }
    
    // For server-side filtered tabs, use infiniteData
    if (!infiniteData?.pages || infiniteData.pages.length === 0) {
      return [];
    }

    // Flatten all loaded pages to get all available orders
    const allLoadedOrders = infiniteData.pages.flatMap((page) => page.data);
    
    // Apply client-side filtering (search)
    let filteredOrders = allLoadedOrders;
    
    // Apply search filter if exists
    if (debouncedSearch.trim()) {
      const searchLower = debouncedSearch.trim().toLowerCase();
      filteredOrders = filteredOrders.filter((order) => {
        const invoice = order.invoice_number?.toLowerCase() || "";
        const name = order.customer?.name?.toLowerCase() || "";
        const phone = order.customer?.phone?.toLowerCase() || "";
        const customerNumber = order.customer?.customer_number?.toLowerCase() || "";
        return invoice.includes(searchLower) ||
               name.includes(searchLower) ||
               phone.includes(searchLower) ||
               customerNumber.includes(searchLower);
      });
    }

    // Calculate pagination - show 25 orders per page
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    
    return filteredOrders.slice(start, end);
  }, [infiniteData, allOrdersForStats, currentPage, pageSize, debouncedSearch, activeTab, orderCategoriesCache, sortOrder, sortOldestFirst]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, debouncedSearch, dateRange, sortOrder]);

  // Calculate stats - each order counted in exactly ONE category
  // CRITICAL: Use database status directly for server-filtered tabs to match display
  // Only use getOrderCategory for client-side tabs (ongoing, late) which need date-based logic
  const stats = useMemo(() => {
    if (!allOrdersForStats.length) {
      return { total: 0, scheduled: 0, ongoing: 0, late: 0, returned: 0, partially_returned: 0, flagged: 0, cancelled: 0 };
    }

    let ongoing = 0;
    let late = 0;
    let returned = 0;
    let scheduled = 0;
    let cancelled = 0;
    let partially_returned = 0;
    let flagged = 0;

    // Single pass through ALL orders for accurate, consistent stats
    for (let i = 0; i < allOrdersForStats.length; i++) {
      const order = allOrdersForStats[i];
      const dbStatus = String(order.status || "").toLowerCase().trim();

      // ✅ FIX: Use getOrderCategory to detect partial returns from items
      // This ensures orders with partial returns are counted correctly even if status is "active"
      const category = order.id
        ? (orderCategoriesCache.get(order.id) ?? getOrderCategory(order))
        : getOrderCategory(order);

      // CRITICAL FIX: Use category for partial returns detection, not just DB status
      switch (dbStatus) {
        case "cancelled":
          cancelled++;
          break;
        case "completed":
          // "completed" in DB = "returned" in UI
          returned++;
          break;
        case "partially_returned":
          // Count orders with status "partially_returned"
          partially_returned++;
          break;
        case "flagged":
          flagged++;
          break;
        case "scheduled":
          scheduled++;
          break;
        case "active":
        case "pending_return":
          // ✅ FIX: Check category to detect partial returns
          // Orders with partial returns should be counted as partially_returned
          if (category === "partially_returned") {
            partially_returned++;
          } else if (category === "late") {
            late++;
          } else {
            ongoing++;
          }
          break;
        default:
          // ✅ FIX: Check category for unknown statuses too
          if (category === "partially_returned") {
            partially_returned++;
          } else if (category === "late") {
            late++;
          } else {
            ongoing++;
          }
          break;
      }
    }

    return {
      total: allOrdersForStats.length,
      scheduled,
      ongoing,
      late,
      returned,
      partially_returned,
      flagged,
      cancelled,
    };
  }, [allOrdersForStats, orderCategoriesCache, getOrderCategory]);


  // Handle cancel order
  const handleCancelOrder = useCallback(async (orderId: string) => {
    if (!confirm("Are you sure you want to cancel this order? This action cannot be undone.")) {
      return;
    }
    try {
      await updateStatusMutation.mutateAsync({
        orderId,
        status: "cancelled",
      });
      showToast("Order cancelled successfully", "success");
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "cancelOrder" });
      showToast(errorMessage, "error");
    }
  }, [updateStatusMutation, showToast]);

  // Handle Start Rental: Convert scheduled order to active
  const handleStartRental = useCallback(async (orderId: string) => {
    try {
      await startRentalMutation.mutateAsync(orderId);
      showToast("Rental started successfully", "success");
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "startRental" });
      showToast(errorMessage, "error");
    }
  }, [startRentalMutation, showToast]);

  // Handle delete order - opens confirmation dialog
  const handleDeleteOrder = useCallback((orderId: string) => {
    setDeleteOrderId(orderId);
    setShowDeleteDialog(true);
  }, []);

  // Confirm delete order
  const confirmDeleteOrder = useCallback(async () => {
    if (!deleteOrderId) return;
    try {
      await deleteMutation.mutateAsync(deleteOrderId);
      showToast("Order deleted successfully", "success");
      setShowDeleteDialog(false);
      setDeleteOrderId(null);
    } catch (error: unknown) {
      const errorMessage = handleApiError(error, { operation: "deleteOrder" });
      showToast(errorMessage, "error");
    }
  }, [deleteOrderId, deleteMutation, showToast]);

  // Format phone number
  const formatPhone = (phone: string) => {
    if (!phone) return "";
    const cleaned = phone.replace(/\D/g, "");
    if (cleaned.length >= 10) {
      return `+91 ${cleaned.slice(0, 2)}...${cleaned.slice(-3)}`;
    }
    return phone;
  };

  // Calculate duration
  const getDuration = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const totalDays = differenceInDays(end, start);
    const totalHours = differenceInHours(end, start);
    const days = Math.max(1, totalDays);
    const hours = totalHours % 24;
    return { days, hours };
  };

  // Get order items count
  const getItemsCount = (order: Order) => {
    if (order.items && Array.isArray(order.items)) {
      return order.items.length;
    }
    return 0;
  };

  // Bulk select
  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedOrders.size === orders.length) {
      setSelectedOrders(new Set());
    } else {
      setSelectedOrders(new Set(orders.map((o) => o.id)));
    }
  };

  // Export CSV
  const handleExportCSV = useCallback(() => {
    const headers = ["Order #", "Customer", "Phone", "Start Date", "End Date", "Status", "Amount Due"];
    const rows = orders.map((order) => {
      const status = getOrderStatus(order.start_date, order.end_date, order.status);
      return [
        order.invoice_number,
        order.customer?.name || "Unknown",
        order.customer?.phone || "",
        format(new Date(order.start_datetime || order.start_date), "dd MMM yyyy HH:mm"),
        format(new Date(order.end_datetime || order.end_date), "dd MMM yyyy HH:mm"),
        status,
        order.total_amount.toString(),
      ];
    });

    const csv = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orders-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV exported successfully", "success");
  }, [orders, showToast]);

  // Pull to refresh
  const pullStartRef = useRef<number>(0);
  const pullDistanceRef = useRef<number>(0);
  const isPullingRef = useRef<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const scrollContainer = document.querySelector('main[data-scroll-container="true"]') as HTMLElement;
    if (!scrollContainer) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (scrollContainer.scrollTop === 0) {
        pullStartRef.current = e.touches[0].clientY;
        isPullingRef.current = false;
      } else {
        pullStartRef.current = 0;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (pullStartRef.current === 0 || scrollContainer.scrollTop > 0) return;
      const currentY = e.touches[0].clientY;
      pullDistanceRef.current = currentY - pullStartRef.current;
      if (pullDistanceRef.current > 50) {
        isPullingRef.current = true;
      }
    };

    const handleTouchEnd = async () => {
      if (pullDistanceRef.current > 80 && scrollContainer.scrollTop === 0 && isPullingRef.current) {
        setIsRefreshing(true);
        try {
          await queryClient.invalidateQueries({ queryKey: ["orders"] });
        } finally {
          setTimeout(() => setIsRefreshing(false), 500);
        }
      }
      pullStartRef.current = 0;
      pullDistanceRef.current = 0;
      isPullingRef.current = false;
    };

    scrollContainer.addEventListener("touchstart", handleTouchStart, { passive: true });
    scrollContainer.addEventListener("touchmove", handleTouchMove, { passive: true });
    scrollContainer.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      scrollContainer.removeEventListener("touchstart", handleTouchStart);
      scrollContainer.removeEventListener("touchmove", handleTouchMove);
      scrollContainer.removeEventListener("touchend", handleTouchEnd);
    };
  }, [queryClient]);

  return (
    <>
      <MobileSidebar open={mobileSidebarOpen} onOpenChange={setMobileSidebarOpen} />

      <div className="min-h-screen bg-gradient-to-br from-[#f7f9fb] via-white to-[#f7f9fb]">
        {/* Premium Background Pattern */}
        <div className="fixed inset-0 -z-10 opacity-30">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(39,52,146,0.05),transparent_50%)]" />
        </div>

        {/* Mobile Hamburger */}
        <div className="md:hidden fixed top-0 left-0 z-30 p-2 bg-white/80 backdrop-blur-sm border-b border-gray-200/60">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileSidebarOpen(true)}
            className="h-10 w-10 p-0"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </div>

        {/* Main Content */}
        <div className="px-4 md:px-6 lg:px-8 py-6 space-y-6 max-w-7xl mx-auto">
          {/* Premium Header */}
          <OrderHeader
            title="Orders"
            subtitle="Manage and track all your rental orders"
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            dateRange={dateRange}
            onDateRangeChange={handleDateRangeChange}
            onCreateOrder={() => router.push("/orders/new")}
            createOrderLabel="New Order"
          />

          {/* Premium Tabs */}
          <Tabs value={activeTab} onValueChange={handleTabChange} className="mb-4">
            <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
              <TabsList className="gap-2 min-w-max md:min-w-0 bg-white/80 backdrop-blur-sm border border-gray-200/60 p-1 rounded-xl">
                <TabsTrigger value="all" className="gap-2 whitespace-nowrap premium-hover">
                  <List className="h-4 w-4" />
                  All
                  {stats.total > 0 && (
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs font-semibold">
                      {stats.total}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="scheduled" className="gap-2 whitespace-nowrap premium-hover">
                  <Calendar className="h-4 w-4" />
                  Scheduled
                  {stats.scheduled > 0 && (
                    <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">
                      {stats.scheduled}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="ongoing" className="gap-2 whitespace-nowrap premium-hover">
                  <Play className="h-4 w-4" />
                  Ongoing
                  {stats.ongoing > 0 && (
                    <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold">
                      {stats.ongoing}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="late" className={`gap-2 whitespace-nowrap premium-hover ${stats.late > 0 ? "text-red-600" : ""}`}>
                  <AlertTriangle className="h-4 w-4" />
                  Late
                  {stats.late > 0 && (
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-semibold pulse-glow">
                      {stats.late}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="returned" className="gap-2 whitespace-nowrap premium-hover">
                  <RefreshCw className="h-4 w-4" />
                  Returned
                  {stats.returned > 0 && (
                    <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-xs font-semibold">
                      {stats.returned}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="partially_returned" className={`gap-2 whitespace-nowrap premium-hover ${stats.partially_returned > 0 ? "text-orange-600" : ""}`}>
                  <Package className="h-4 w-4" />
                  Partial
                  {stats.partially_returned > 0 && (
                    <span className="px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs font-semibold">
                      {stats.partially_returned}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="flagged" className={`gap-2 whitespace-nowrap premium-hover ${stats.flagged > 0 ? "text-yellow-600" : ""}`}>
                  <AlertTriangle className="h-4 w-4" />
                  Flagged
                  {stats.flagged > 0 && (
                    <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 rounded-full text-xs font-semibold">
                      {stats.flagged}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="cancelled" className="gap-2 whitespace-nowrap premium-hover">
                  <X className="h-4 w-4" />
                  Cancelled
                  {stats.cancelled > 0 && (
                    <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full text-xs font-semibold">
                      {stats.cancelled}
                    </span>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>
          </Tabs>

          {/* Sort control (old to latest) - available on tabs where all orders are loaded client-side,
              so the oldest late orders can be surfaced at the top */}
          {sortableTabs.includes(activeTab) && (
            <div className="flex items-center justify-end mb-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2 bg-white/80 backdrop-blur-sm border-gray-200/60 premium-hover">
                    <ArrowDownUp className="h-4 w-4" />
                    {sortOrder === "oldest"
                      ? activeTab === "late" ? "Oldest First (Longest Overdue)" : "Oldest First"
                      : "Latest First"}
                    <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="right">
                  <DropdownMenuItem onClick={() => handleSortChange("latest")} className="gap-2">
                    <Check className={`h-4 w-4 ${sortOrder === "latest" ? "opacity-100" : "opacity-0"}`} />
                    <span className="flex flex-col">
                      <span className="font-medium">Latest First</span>
                      <span className="text-xs text-gray-500">Newest orders at the top</span>
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleSortChange("oldest")} className="gap-2">
                    <Check className={`h-4 w-4 ${sortOrder === "oldest" ? "opacity-100" : "opacity-0"}`} />
                    <span className="flex flex-col">
                      <span className="font-medium">Oldest First (Old to Latest)</span>
                      <span className="text-xs text-gray-500">
                        {activeTab === "late"
                          ? "Most overdue orders at the top"
                          : "Oldest orders at the top"}
                      </span>
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          {/* Premium Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
            {[
              { label: "Total", value: stats.total, icon: Package, color: "gray" },
              { label: "Scheduled", value: stats.scheduled, icon: Calendar, color: "blue" },
              { label: "Ongoing", value: stats.ongoing, icon: Play, color: "orange" },
              { label: "Late", value: stats.late, icon: AlertTriangle, color: "red", urgent: stats.late > 0 },
              { label: "Returned", value: stats.returned, icon: CheckCircle, color: "green" },
              { label: "Partial", value: stats.partially_returned, icon: Package, color: "orange" },
              { label: "Cancelled", value: stats.cancelled, icon: X, color: "gray" },
            ].map((stat, index) => (
              <Card
                key={stat.label}
                className={`p-4 rounded-xl border premium-hover ${stat.urgent ? "border-red-200 bg-red-50/50 pulse-glow" : "border-gray-200 bg-white/80 backdrop-blur-sm"
                  }`}
                style={{
                  animation: `fadeInUp 0.5s ease-out ${index * 0.05}s forwards`,
                  opacity: 0,
                }}
              >
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg ${stat.color === "red" ? "bg-red-100" :
                    stat.color === "orange" ? "bg-orange-100" :
                      stat.color === "green" ? "bg-green-100" :
                        stat.color === "blue" ? "bg-blue-100" :
                          "bg-gray-100"
                    }`}>
                    <stat.icon className={`h-4 w-4 ${stat.color === "red" ? "text-red-600" :
                      stat.color === "orange" ? "text-orange-600" :
                        stat.color === "green" ? "text-green-600" :
                          stat.color === "blue" ? "text-blue-600" :
                            "text-gray-600"
                      }`} />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-gray-500 mb-0.5">{stat.label}</p>
                    <p className={`text-xl font-bold ${stat.urgent ? "text-red-600" : "text-gray-900"
                      }`}>{stat.value}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Pull to Refresh Indicator */}
          {isRefreshing && (
            <div className="flex justify-center py-2 mb-4 animate-fade-in">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#273492]" />
            </div>
          )}

          {/* Premium Table */}
          <div className="bg-white/80 backdrop-blur-sm rounded-xl border border-gray-200/60 overflow-hidden shadow-lg">
            <Table>
              <TableHeader className="bg-gradient-to-r from-gray-50 to-gray-100/50 border-b-2 border-gray-200">
                <TableRow className="border-b border-gray-200 hover:bg-transparent">
                  <TableHead className="min-w-[150px] font-bold text-gray-900">Order ID</TableHead>
                  <TableHead className="min-w-[180px] font-bold text-gray-900">Customer</TableHead>
                  <TableHead className="min-w-[250px] font-bold text-gray-900">Schedule</TableHead>
                  <TableHead className="min-w-[120px] font-bold text-gray-900">Status</TableHead>
                  <TableHead className="min-w-[150px] font-bold text-gray-900">Phone Number</TableHead>
                  <TableHead className="min-w-[120px] font-bold text-gray-900">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {/* Loading State - Skeletons */}
                {isLoading ? (
                  [...Array(8)].map((_, i) => (
                    <TableRow key={`skeleton-${i}`} className="border-b border-gray-200">
                      <TableCell>
                        <Skeleton className="h-6 w-32 shimmer-premium" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-40 shimmer-premium" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-48 shimmer-premium" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-20 rounded-full shimmer-premium" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-6 w-28 shimmer-premium" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-8 w-24 shimmer-premium" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : !error && paginatedOrders.length > 0 ? (
                  // Table rows with paginated orders - Premium with animations
                  paginatedOrders.map((order, index) => (
                    <OrderTableRow
                      key={order.id}
                      order={order}
                      canCancel={checkCanCancelOrder(order)}
                      onStartRental={handleStartRental}
                      onCancel={handleCancelOrder}
                      onDelete={handleDeleteOrder}
                      isStartingRental={startRentalMutation.isPending}
                      onClick={() => router.push(`/orders/${order.id}`)}
                    />
                  ))
                ) : null}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {!isLoading && !error && totalCount > 0 && totalPages > 1 && (
            <div className="mt-6 pt-6 border-t border-gray-200">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalCount} // ✅ Use server count, not filtered orders length
                pageSize={pageSize}
                onPageChange={(page) => {
                  setCurrentPage(page);
                  // Scroll to top smoothly
                  const scrollContainer = document.querySelector('main[data-scroll-container="true"]') as HTMLElement;
                  if (scrollContainer) {
                    scrollContainer.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
              />
              {/* Show loading indicator when fetching next page */}
              {isFetchingNextPage && (
                <div className="text-center mt-2 text-sm text-gray-500">
                  Loading more orders...
                </div>
              )}
            </div>
          )}

          {/* Error State */}
          {error && !isLoading && (
            <OrderErrorState
              title="Failed to load orders"
              message="Please check your connection and try again"
              onRetry={() => queryClient.invalidateQueries({ queryKey: ["orders"] })}
            />
          )}

          {/* Empty State */}
          {!isLoading && !error && paginatedOrders.length === 0 && totalCount === 0 && (
            <OrderEmptyState
              title="No orders found"
              description="Create your first order to get started"
              actionLabel="New Order"
              onAction={() => router.push("/orders/new")}
            />
          )}

          {/* Mobile: Premium Cards */}
          {!isLoading && !error && paginatedOrders.length > 0 && (
            <div className="md:hidden space-y-4 mt-4">
              {paginatedOrders.map((order, index) => {
                const startDate = order.start_datetime || order.start_date;
                return (
                  <div
                    key={order.id}
                    style={{
                      animation: `fadeInUp 0.5s ease-out ${index * 0.05}s forwards`,
                      opacity: 0,
                    }}
                  >
                    <OrderCard
                      order={order}
                      onCancel={handleCancelOrder}
                      canCancel={checkCanCancelOrder(order)}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Bulk Actions */}
          {selectedOrders.size > 0 && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-white rounded-lg shadow-lg border border-gray-200 px-4 py-3 flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700">
                {selectedOrders.size} selected
              </span>
              <Button size="sm" variant="outline" onClick={handleExportCSV}>
                <Download className="h-4 w-4 mr-1" />
                Export
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedOrders(new Set())}
              >
                Clear
              </Button>
            </div>
          )}

        </div>

        {/* Premium Mobile Floating Action Button */}
        <div className="md:hidden fixed bottom-20 right-4 z-30">
          <Button
            onClick={() => router.push("/orders/new")}
            className="h-14 w-14 rounded-full bg-gradient-to-r from-[#273492] to-[#1f2a7a] hover:from-[#1f2a7a] hover:to-[#273492] text-white shadow-xl hover:shadow-2xl premium-hover transition-all duration-300 hover:scale-110"
          >
            <Plus className="h-6 w-6" />
          </Button>
        </div>

      </div>

      {/* Delete Confirmation Dialog */}
      {showDeleteDialog && (
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <Trash2 className="h-5 w-5" />
                Delete Order
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <p className="text-sm text-gray-700">
                Are you sure you want to delete this order?
              </p>
              <p className="text-sm text-red-600 font-semibold">
                ⚠️ This action cannot be undone. All order data will be permanently deleted.
              </p>
            </div>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowDeleteDialog(false);
                  setDeleteOrderId(null);
                }}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDeleteOrder}
                disabled={deleteMutation.isPending}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleteMutation.isPending ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete Order
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
