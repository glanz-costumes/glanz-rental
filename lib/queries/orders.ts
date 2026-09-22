// @ts-nocheck
import { createClient } from "@/lib/supabase/client";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { logger } from "@/lib/utils/logger";
import { Order, OrderFormData, OrderStatus } from "@/lib/types";

// ... previous imports and interfaces ...

export function useOrdersInfinite(branchId: string | null, filters?: { status?: string; searchQuery?: string; dateRange?: { start: Date; end: Date; option?: string } }) {
  const supabase = createClient();

  return useInfiniteQuery({
    // CRITICAL FIX: Make query key explicit and serializable
    // Don't use the filters object directly (Date objects don't serialize well for cache keys)
    queryKey: [
      "orders-infinite",
      branchId,
      filters?.status || "all",
      filters?.dateRange?.start?.toISOString() || "",
      filters?.dateRange?.end?.toISOString() || "",
      filters?.dateRange?.option || "alltime"
    ],
    enabled: !!branchId, // ✅ STRICT: Only enable query when branchId is provided
    queryFn: async ({ pageParam = 0 }) => {
      // ✅ STRICT BRANCH FILTERING: Return empty if no branchId is provided
      // Orders must be filtered by branch - no branch means no orders
      if (!branchId) {
        return {
          data: [],
          nextPage: undefined,
          count: 0,
        };
      }

      // ✅ FIX: Fetch minimal item data needed for category determination
      // We need damage_fee, returned_quantity, return_status to determine if order is flagged
      let query = supabase
        .from("orders")
        .select(`
          *,
          customer:customers!inner(id, name, phone, email),
          items:order_items(id, damage_fee, returned_quantity, return_status, quantity)
        `, { count: 'exact' })
        .eq("branch_id", branchId) // ✅ STRICT: Always filter by branch_id
        .order("created_at", { ascending: false });

      // CRITICAL: Apply status filter - this is the most important filter
      if (filters?.status && filters.status !== "all") {
        // Double-check: ensure we're filtering by the exact status
        query = query.eq("status", filters.status);

        // DEBUG: Log the filter being applied (only in development)
        if (process.env.NODE_ENV === 'development') {
          logger.debug(`Filtering by status: "${filters.status}"`, { context: "useOrdersInfinite", status: filters.status });
        }
      }

      if (filters?.searchQuery) {
        // ✅ FIX: Correct search query with proper table prefix
        // Search by invoice number or customer name/phone
        query = query.or(`invoice_number.ilike.%${filters.searchQuery}%,customers.name.ilike.%${filters.searchQuery}%,customers.phone.ilike.%${filters.searchQuery}%`);
      }

      // ✅ FIX: Skip date filter for "alltime" or "clear" to fetch all orders
      // This ensures consistency with dashboard and shows correct total count
      if (filters?.dateRange) {
        const dateRangeOption = filters.dateRange.option;
        const isAllTimeFilter = dateRangeOption === "alltime" || dateRangeOption === "clear";

        // Only apply date range filter if NOT "alltime" or "clear"
        if (!isAllTimeFilter) {
          query = query
            .gte("created_at", filters.dateRange.start.toISOString())
            .lte("created_at", filters.dateRange.end.toISOString());
        }
      }

      // ✅ FIX: Change page size from 10 to 25 orders per page
      const { data, error, count } = await query
        .range(pageParam * 25, (pageParam + 1) * 25 - 1);

      if (error) {
        logger.error("Error fetching orders", error, { context: "useOrdersInfinite", branchId, filters });
        throw error;
      }

      // ✅ FIX: Removed client-side status filtering
      // RLS policies now correctly filter data at database level
      // If wrong status orders appear, it indicates RLS policy issue (should be fixed in Phase 1)
      if (process.env.NODE_ENV === 'development' && filters?.status && filters.status !== "all" && data && data.length > 0) {
        const wrongStatusOrders = data.filter((order: Order) => order.status !== filters.status);
        if (wrongStatusOrders.length > 0) {
          logger.warn("Database returned orders with wrong status (RLS policy issue)", {
            context: "useOrdersInfinite",
            expectedStatus: filters.status,
            wrongOrdersCount: wrongStatusOrders.length,
            wrongOrders: wrongStatusOrders.map((o: Order) => ({ id: o.id, status: o.status, invoice: o.invoice_number })),
          });
        }
      }

      return {
        data: data as Order[],
        count: count || 0,
        // ✅ FIX: Check if there are more pages (25 orders means there might be more)
        nextPage: data.length === 25 ? pageParam + 1 : undefined,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    // ✅ FIX: Proper caching strategy for better performance
    refetchOnMount: "always", // Always refetch on mount
    // ✅ FIX: Allow stale data for 30 seconds (better UX, less DB load)
    staleTime: 30000, // 30 seconds
    // ✅ FIX: Keep in cache for 5 minutes
    gcTime: 300000, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when user returns to tab
  });
}

export const useOrders = useOrdersInfinite;

export function useOrder(id: string) {
  const supabase = createClient();

  return useQuery({
    queryKey: ["order", id],
    queryFn: async () => {
      // Handle empty or invalid IDs gracefully
      if (!id || id === "undefined" || id === "null" || id.trim() === "") {
        throw new Error("Invalid order ID");
      }

      const { data, error } = await supabase
        .from("orders")
        .select(`
          *,
          customer:customers(*),
          items:order_items(*),
          staff:profiles!orders_staff_id_fkey(full_name, username)
        `)
        .eq("id", id)
        .single();

      if (error) {
        // Handle specific Supabase error codes
        if (error.code === "PGRST116") {
          // No rows returned - order doesn't exist
          throw new Error(`Order not found`);
        }

        // Log error with proper serialization
        const errorMessage = error.message || "Unknown error";
        const errorCode = error.code || "UNKNOWN";
        const errorDetails = {
          message: errorMessage,
          code: errorCode,
          details: error.details || null,
          hint: error.hint || null,
        };

        logger.error("Error fetching order", error, { context: "useOrder", orderId, errorDetails });

        // Throw a more descriptive error
        throw new Error(`Failed to fetch order: ${errorMessage}`);
      }

      if (!data) {
        throw new Error("Order not found");
      }

      return data as Order;
    },
    enabled: !!id && id !== "undefined" && id !== "null" && id.trim() !== "",
    retry: (failureCount, error: any) => {
      // Don't retry on "not found" errors
      if (error?.message?.includes("not found") || error?.message?.includes("Order not found")) {
        return false;
      }
      // Retry up to 2 times for other errors
      return failureCount < 2;
    },
  });
}

/**
 * Create a new rental order using database transaction
 * 
 * IMPORTANT: Uses database function for atomic creation
 * - All order and items created in single transaction
 * - Automatic rollback if any part fails
 * - No partial orders possible
 * 
 * CALCULATION NOTES:
 * - total_amount: Contains ONLY rental amount (subtotal + GST)
 * - security_deposit_amount: Stored SEPARATELY, NOT included in total_amount
 * - Security deposit is a separate transaction (collected/refunded independently)
 * - Late fees and damage fees are added later during return processing
 */
export function useCreateOrder() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (data: OrderFormData) => {
      // 1. Create or get customer (still done separately as it may be reused)
      let customerId = data.customerId;

      if (!customerId && data.newCustomer) {
        const { data: customer, error: customerError } = await supabase
          .from("customers")
          .insert({
            name: data.newCustomer.name,
            phone: data.newCustomer.phone,
            email: data.newCustomer.email,
            address: data.newCustomer.address,
            branch_id: data.branchId,
          })
          .select()
          .single();

        if (customerError) throw customerError;
        customerId = customer.id;
      }

      if (!customerId) throw new Error("Customer is required");

      // 2. Create order with items using database transaction function
      // This ensures atomic creation - either everything succeeds or everything fails
      const securityDepositAmount = data.securityDeposit || 0;

      const { data: result, error: orderError } = await supabase.rpc(
        'create_order_with_items',
        {
          p_customer_id: customerId,
          p_branch_id: data.branchId,
          p_staff_id: data.staffId,
          p_invoice_number: data.invoiceNumber,
          p_status: data.status,
          p_total_amount: data.totalAmount, // Rental amount only (subtotal + GST)
          p_subtotal: data.subtotal,
          p_gst_amount: data.gstAmount || 0,
          p_start_date: data.rentalStart.toISOString(),
          p_end_date: data.rentalEnd.toISOString(),
          p_security_deposit_amount: securityDepositAmount, // Stored separately
          p_security_deposit_collected: securityDepositAmount > 0 ? true : false,
          p_notes: data.notes || '',
          p_items: data.items.map((item) => ({
            product_name: item.product_name,
            quantity: item.quantity,
            price_per_day: item.price_per_day,
            days: item.days || 1,
            line_total: item.line_total,
            photo_url: item.photo_url,
          })),
          p_gst_rate: data.gstRate !== undefined ? data.gstRate : null,
        }
      );

      if (orderError) {
        logger.error("Order creation error", orderError, { context: "useCreateOrder" });
        throw orderError;
      }

      // Return the created order ID
      return {
        id: result[0].order_id,
        invoice_number: result[0].order_invoice_number,
        items_created: result[0].items_created,
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
    },
  });
}


/**
 * Update an existing rental order
 * 
 * IMPORTANT CALCULATION NOTES:
 * - total_amount: Contains ONLY rental amount (subtotal + GST)
 * - Security deposit is NOT updated here (use useUpdateSecurityDeposit instead)
 * - Late fees and damage fees are added separately during return processing
 * 
 * VALIDATION:
 * - For structural edits (items, dates): Only scheduled orders can be edited
 * - For billing-only edits: Can be done on any non-completed order
 */
export function useUpdateOrder() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      invoice_number,
      start_date,
      end_date,
      total_amount,
      subtotal,
      gst_amount,
      items,
      security_deposit_amount,
      security_deposit_collected,
      allowStructuralEdit = false, // Set to true to allow structural edits (items, dates)
      isSuperAdmin = false, // Super admin can edit any order regardless of status
      gstRate,
    }: {
      orderId: string;
      invoice_number: string;
      start_date: Date | string;
      end_date: Date | string;
      total_amount: number; // Rental amount only (subtotal + GST), NOT including security deposit
      subtotal: number;
      gst_amount: number;
      items: any[];
      security_deposit_amount?: number;
      security_deposit_collected?: boolean;
      allowStructuralEdit?: boolean; // If true, allows editing items and dates
      isSuperAdmin?: boolean; // If true, bypasses status restrictions
      gstRate?: number;
    }) => {
      // ✅ VALIDATION: Check if order can be structurally edited
      // Super admin can edit any order - bypass status restrictions
      if (allowStructuralEdit && !isSuperAdmin) {
        // Fetch current order to check status
        const { data: currentOrder, error: fetchError } = await supabase
          .from("orders")
          .select("status, start_datetime, start_date")
          .eq("id", orderId)
          .single();

        if (fetchError) throw fetchError;

        // Only scheduled orders can be structurally edited (non-superadmin)
        if (currentOrder.status !== "scheduled") {
          throw new Error(
            `Cannot edit order structure. Only scheduled orders can be edited. Current status: ${currentOrder.status}`
          );
        }

        // Double-check: start datetime must be in the future
        const startDateTime = currentOrder.start_datetime || currentOrder.start_date;
        if (startDateTime) {
          const startDate = new Date(startDateTime);
          const now = new Date();
          if (startDate <= now) {
            throw new Error(
              "Cannot edit scheduled order. The rental start time has already passed."
            );
          }
        }
      }

      // 1. Update order details
      // NOTE: total_amount = rental amount only, security deposit is NOT included
      const orderUpdate: any = {
        invoice_number,
        start_date: new Date(start_date).toISOString(),
        end_date: new Date(end_date).toISOString(),
        start_datetime: new Date(start_date).toISOString(),
        end_datetime: new Date(end_date).toISOString(),
        total_amount, // Rental amount only (subtotal + GST)
        subtotal,
        gst_amount,
        gst_rate: gstRate !== undefined ? gstRate : null,
      };

      // ✅ FIX: Add security deposit fields if provided
      if (security_deposit_amount !== undefined) {
        orderUpdate.security_deposit_amount = security_deposit_amount;
      }
      if (security_deposit_collected !== undefined) {
        orderUpdate.security_deposit_collected = security_deposit_collected;
      }

      const { data: order, error: orderError } = await supabase
        .from("orders")
        .update(orderUpdate)
        .eq("id", orderId)
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. Update items (UPDATE/UPSERT instead of DELETE+INSERT) - Only if structural edit is allowed
      // ✅ FIX: Switch from DELETE+INSERT to UPDATE/UPSERT to prevent duplicates when RLS blocks delete
      if (allowStructuralEdit) {
        // ✅ FIX: Fetch existing items first to match by ID
        const { data: existingItems, error: fetchItemsError } = await supabase
          .from("order_items")
          .select("id, product_name, quantity, price_per_day, days, line_total, photo_url")
          .eq("order_id", orderId);

        if (fetchItemsError) throw fetchItemsError;

        const existingItemsMap = new Map(
          (existingItems || []).map((item: any) => [item.id, item])
        );

        // Track which items we've processed to prevent duplicates
        const processedItemIds = new Set<string>();

        if (items && items.length > 0) {
          // Process each incoming item
          for (const item of items) {
            const itemId = item.id;

            // ✅ FIX: Match by ID first (if available)
            if (itemId && existingItemsMap.has(itemId)) {
              // Update existing item
              const { error: updateError } = await supabase
                .from("order_items")
                .update({
                  product_name: item.product_name,
                  photo_url: item.photo_url,
                  quantity: item.quantity,
                  price_per_day: item.price_per_day,
                  days: item.days,
                  line_total: item.line_total,
                })
                .eq("id", itemId);

              if (updateError) throw updateError;
              processedItemIds.add(itemId);
            } else {
              // ✅ FIX: Try to match by composite key (product_name + price + quantity) for items without ID
              // This handles cases where item properties changed but we still want to update
              const matchingExisting = Array.from(existingItemsMap.values()).find(
                (existing: any) =>
                  !processedItemIds.has(existing.id) &&
                  existing.product_name === item.product_name &&
                  Math.abs(existing.price_per_day - (item.price_per_day || 0)) < 0.01 &&
                  existing.quantity === item.quantity
              );

              if (matchingExisting) {
                // Update matched item
                const { error: updateError } = await supabase
                  .from("order_items")
                  .update({
                    product_name: item.product_name,
                    photo_url: item.photo_url,
                    quantity: item.quantity,
                    price_per_day: item.price_per_day,
                    days: item.days,
                    line_total: item.line_total,
                  })
                  .eq("id", matchingExisting.id);

                if (updateError) throw updateError;
                processedItemIds.add(matchingExisting.id);
              } else {
                // Insert as new item (no match found)
                const { error: insertError } = await supabase
                  .from("order_items")
                  .insert({
                    order_id: orderId,
                    product_name: item.product_name,
                    photo_url: item.photo_url,
                    quantity: item.quantity,
                    price_per_day: item.price_per_day,
                    days: item.days,
                    line_total: item.line_total,
                  });

                if (insertError) throw insertError;
              }
            }
          }
        }

        // ✅ FIX: Delete removed items (items that weren't processed/updated)
        // Only delete items that weren't processed (removed from the order)
        const itemsToDelete = Array.from(existingItemsMap.keys()).filter(
          (id) => !processedItemIds.has(id)
        );

        if (itemsToDelete.length > 0) {
          // Delete items that were removed from the order
          const { error: deleteError } = await supabase
            .from("order_items")
            .delete()
            .in("id", itemsToDelete);

          // Throw error if deletion fails - this should not happen with proper RLS policies
          if (deleteError) {
            logger.error("Failed to delete removed order items", deleteError, {
              context: "useUpdateOrder",
              orderId,
              itemsToDelete,
            });
            throw new Error(
              `Failed to delete removed items from order: ${deleteError.message}`
            );
          }
        }
      }

      return order;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
    },
  });
}

/**
 * Update a scheduled order with full structural editing capabilities
 * 
 * This mutation is specifically for scheduled orders and allows:
 * - Adding/removing items
 * - Changing quantities and prices
 * - Updating dates (as long as start is still in future)
 * 
 * VALIDATION:
 * - Order must be scheduled
 * - Start datetime must be in the future
 * - All items must be valid
 * 
 * This is a convenience wrapper around useUpdateOrder with allowStructuralEdit=true
 * 
 * Usage:
 * ```ts
 * const updateScheduledOrder = useUpdateScheduledOrder();
 * await updateScheduledOrder.mutateAsync({ ... });
 * ```
 */
export function useUpdateScheduledOrder() {
  // Use the main update mutation with structural edit enabled
  // This is safe because hooks are called at the top level
  const updateOrderMutation = useUpdateOrder();

  // Return a compatible interface that wraps the mutation
  return {
    mutateAsync: async (params: {
      orderId: string;
      invoice_number: string;
      start_date: Date | string;
      end_date: Date | string;
      total_amount: number;
      subtotal: number;
      gst_amount: number;
      items: any[];
      security_deposit_amount?: number;
      security_deposit_collected?: boolean;
      gstRate?: number;
    }) => {
      // Call the underlying mutation with allowStructuralEdit=true
      return updateOrderMutation.mutateAsync({
        ...params,
        allowStructuralEdit: true,
      });
    },
    isPending: updateOrderMutation.isPending,
    isError: updateOrderMutation.isError,
    error: updateOrderMutation.error,
  };
}

export function useStartRental() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .update({
          status: "active",
          start_datetime: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
    },
  });
}

/**
 * Mark security deposit as collected for an order
 * Used when deposit was added but not collected at time of order creation
 */
export function useCollectSecurityDeposit() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const { data, error } = await supabase
        .from("orders")
        .update({
          security_deposit_collected: true,
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
    },
  });
}

/**
 * Update security deposit amount and/or collection status
 * Can be used anytime before order is completed/returned
 */
export function useUpdateSecurityDeposit() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      amount,
      collected,
    }: {
      orderId: string;
      amount?: number;
      collected?: boolean;
    }) => {
      const updates: any = {};

      if (amount !== undefined) {
        updates.security_deposit_amount = amount;
      }

      if (collected !== undefined) {
        updates.security_deposit_collected = collected;
      }

      const { data, error } = await supabase
        .from("orders")
        .update(updates)
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
    },
  });
}

export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: OrderStatus }) => {
      const { data, error } = await supabase
        .from("orders")
        .update({ status })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
    },
  });
}



export function useUpdateOrderBilling() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  return useMutation({
    mutationFn: async ({
      orderId,
      invoice_number,
      subtotal,
      gst_amount,
      total_amount,
      gstRate,
    }: {
      orderId: string;
      invoice_number: string;
      subtotal: number;
      gst_amount: number;
      total_amount: number;
      gstRate?: number;
    }) => {
      const { data: order, error } = await supabase
        .from("orders")
        .update({
          invoice_number,
          total_amount,
          subtotal,
          gst_amount,
          gst_rate: gstRate !== undefined ? gstRate : null,
          // Note: updated_at column doesn't exist in orders table
        })
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return order;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
    },
  });
}



/*
export function useProcessOrderReturn() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      items,
      notes,
      damageFeeTotal,
      lateFee,
      lateReturned,
      status // Allow explicit status setting (e.g. 'partially_returned')
    }: {
      orderId: string;
      items: any[];
      notes?: string;
      damageFeeTotal: number;
      lateFee: number;
      lateReturned: boolean;
      status?: OrderStatus;
    }) => {
      // 1. Update items
      for (const item of items) {
        const itemUpdate: any = {
          return_status: item.return_status,
        };

        if (item.return_status === 'returned') {
          itemUpdate.returned_quantity = item.returned_quantity;
          itemUpdate.actual_return_date = new Date().toISOString();
        }

        if (item.damage_fee !== undefined) itemUpdate.damage_fee = item.damage_fee;
        if (item.damage_description !== undefined) itemUpdate.damage_description = item.damage_description;
        if (item.missing_note !== undefined) itemUpdate.missing_note = item.missing_note;
        if (item.late_return !== undefined) itemUpdate.late_return = item.late_return;

        const { error } = await supabase
          .from("order_items")
          .update(itemUpdate)
          .eq("id", item.id);

        if (error) throw error;
      }

      // 2. Update order
      const orderUpdate: any = {
        damage_fee_total: damageFeeTotal,
        late_fee: lateFee,
        late_returned: lateReturned,
      };

      if (notes) orderUpdate.completion_notes = notes;
      if (status) {
        orderUpdate.status = status;
        // ✅ FIX: Do NOT update end_date or end_datetime when completing order
        // The end_date should remain the same as the original rental end date
        // The actual return date is stored in item.actual_return_date, not in order.end_date
      }

      const { data, error } = await supabase
        .from("orders")
        .update(orderUpdate)
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
    },
  });
}
*/

export function useProcessOrderReturn() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      itemReturns,
      notes,
      lateFee,
      discount,
      status
    }: {
      orderId: string;
      itemReturns: Array<{
        itemId: string;
        returnStatus: "returned" | "missing" | "not_yet_returned";
        returned_quantity?: number;
        damage_fee?: number;
        damage_description?: string;
        actualReturnDate?: string;
        late_return?: boolean;
        missing_note?: string;
      }>;
      notes?: string;
      lateFee?: number;
      discount?: number;
      status?: OrderStatus;
    }) => {
      let calcDamageFeeTotal = 0;
      let isLateReturn = false;

      // ✅ PERFORMANCE FIX: Calculate totals first (no DB calls)
      itemReturns.forEach((item) => {
        if (item.damage_fee !== undefined) {
          calcDamageFeeTotal += (item.damage_fee || 0);
        }
        if (item.late_return) {
          isLateReturn = true;
        }
      });

      // ✅ PERFORMANCE FIX: Update all items in parallel instead of sequentially
      // This reduces time from N * query_time to 1 * query_time (where N = number of items)
      const itemUpdatePromises = itemReturns.map((item) => {
        const itemUpdate: any = {
          return_status: item.returnStatus,
        };

        if (item.returned_quantity !== undefined) itemUpdate.returned_quantity = item.returned_quantity;
        if (item.actualReturnDate) itemUpdate.actual_return_date = item.actualReturnDate;
        if (item.damage_fee !== undefined) itemUpdate.damage_fee = item.damage_fee;
        if (item.damage_description !== undefined) itemUpdate.damage_description = item.damage_description;
        if (item.missing_note !== undefined) itemUpdate.missing_note = item.missing_note;
        if (item.late_return !== undefined) itemUpdate.late_return = item.late_return;

        return supabase
          .from("order_items")
          .update(itemUpdate)
          .eq("id", item.itemId);
      });

      // Wait for all item updates to complete in parallel
      const itemUpdateResults = await Promise.all(itemUpdatePromises);

      // Check for errors
      for (const result of itemUpdateResults) {
        if (result.error) throw result.error;
      }

      // 2. Update order
      const orderUpdate: any = {};

      if (calcDamageFeeTotal > 0) orderUpdate.damage_fee_total = calcDamageFeeTotal;
      if (lateFee !== undefined) orderUpdate.late_fee = lateFee;
      if (discount !== undefined && discount > 0) orderUpdate.discount_amount = discount;
      if (isLateReturn) orderUpdate.late_returned = true;

      if (notes) orderUpdate.completion_notes = notes;
      if (status) {
        orderUpdate.status = status;
        // ✅ FIX: Do NOT update end_date or end_datetime when completing order
        // The end_date should remain the same as the original rental end date
        // The actual return date is stored in item.actual_return_date, not in order.end_date
      }

      // ✅ PERFORMANCE FIX: Remove unnecessary database query
      // We can determine if all items are returned from itemReturns array (already have the data)
      // No need to fetch order again - this saves 1 database round trip
      if (!status && calcDamageFeeTotal > 0) {
        // Check if all items are returned based on itemReturns data (no DB query needed)
        // We need to know the original item quantities, but we can infer from itemReturns
        // If status wasn't set but there's damage, and we have itemReturns, we can check locally
        // However, we don't have original quantities here, so we'll let the frontend handle status determination
        // The frontend already calculates status correctly before calling this mutation
      }

      const { data, error } = await supabase
        .from("orders")
        .update(orderUpdate)
        .eq("id", orderId)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order", data.id] });
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
    },
  });
}

// Helper to build search filter
async function buildSearchFilter(supabase: any, searchQuery: string) {
  // 1. Find matching customers first
  const { data: customers } = await supabase
    .from("customers")
    .select("id")
    .or(`name.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`);

  const customerIds = customers?.map((c: any) => c.id) || [];

  // 2. Build OR filter: Invoice Number OR Customer ID Match
  let orFilter = `invoice_number.ilike.%${searchQuery}%`;

  if (customerIds.length > 0) {
    orFilter += `,customer_id.in.(${customerIds.join(',')})`;
  }

  return orFilter;
}

// Query for fetching completed orders for invoices
export function useCompletedOrders(
  branchId: string | null,
  filters?: {
    searchQuery?: string;
    dateRange?: { start: Date; end: Date };
    page?: number;
    limit?: number;
  }
) {
  const supabase = createClient();
  const page = filters?.page || 1;
  const limit = filters?.limit || 25;

  return useQuery({
    queryKey: ["completed-orders", branchId, filters],
    enabled: !!branchId, // ✅ STRICT: Only enable query when branchId is provided
    queryFn: async () => {
      // ✅ STRICT BRANCH FILTERING: Return empty if no branchId is provided
      // Invoices must be filtered by branch - no branch means no invoices
      if (!branchId) {
        return {
          data: [],
          count: 0,
        };
      }

      let query = supabase
        .from("orders")
        .select(`
          *,
          customer:customers!inner(*),
          items:order_items(*),
          staff:profiles!orders_staff_id_fkey(id, username, full_name)
        `, { count: 'exact' })
        .eq("branch_id", branchId) // ✅ STRICT: Always filter by branch_id
        .in("status", ["completed", "flagged"])
        .order("created_at", { ascending: false });

      if (filters?.searchQuery) {
        const orFilter = await buildSearchFilter(supabase, filters.searchQuery);
        query = query.or(orFilter);
      }

      if (filters?.dateRange) {
        // Adjust end date to include the full day
        const endDate = new Date(filters.dateRange.end);
        endDate.setHours(23, 59, 59, 999);

        query = query
          .gte("created_at", filters.dateRange.start.toISOString())
          .lte("created_at", endDate.toISOString());
      }

      // Pagination
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) {
        logger.error("Error fetching completed orders", error, { context: "getCompletedOrdersForExport", branchId, dateRange });
        throw error;
      }

      return { data, count };
    },
  });
}

// Direct fetch function for export (bypasses hooks/pagination)
export async function getCompletedOrdersForExport(
  branchId: string | null,
  filters?: {
    searchQuery?: string;
    dateRange?: { start: Date; end: Date };
  }
) {
  const supabase = createClient();

  let query = supabase
    .from("orders")
    .select(`
      created_at,
      invoice_number,
      order_number,
      total_amount,
      gst_amount,
      status,
      customer:customers!inner(name, phone)
    `)
    .in("status", ["completed", "flagged"])
    .order("created_at", { ascending: false });

  if (branchId) {
    query = query.eq("branch_id", branchId);
  }

  if (filters?.searchQuery) {
    const orFilter = await buildSearchFilter(supabase, filters.searchQuery);
    query = query.or(orFilter);
  }

  if (filters?.dateRange) {
    const endDate = new Date(filters.dateRange.end);
    endDate.setHours(23, 59, 59, 999);

    query = query
      .gte("created_at", filters.dateRange.start.toISOString())
      .lte("created_at", endDate.toISOString());
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/**
 * Hook to delete an order (super admin only)
 * 
 * Only completed, flagged, or partially returned orders can be deleted.
 * Requires super_admin role.
 * 
 * @returns Mutation object for deleting orders
 * 
 * @example
 * ```typescript
 * const deleteMutation = useDeleteOrder();
 * 
 * const handleDelete = async () => {
 *   try {
 *     await deleteMutation.mutateAsync(orderId);
 *     toast.success("Order deleted");
 *   } catch (error) {
 *     toast.error("Failed to delete order");
 *   }
 * };
 * ```
 */
export function useDeleteOrder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (orderId: string) => {
      const response = await fetch(`/api/orders/delete?id=${orderId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete order");
      }

      return response.json();
    },
    onSuccess: () => {
      // Invalidate all order-related queries
      queryClient.invalidateQueries({ queryKey: ["orders-infinite"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["order"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    },
    onError: (error) => {
      logger.error("Error deleting order", error, { context: "useDeleteOrder" });
    },
  });
}

