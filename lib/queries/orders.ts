// @ts-nocheck
import { createClient } from "@/lib/supabase/client";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
    queryFn: async ({ pageParam = 0 }) => {
      let query = supabase
        .from("orders")
        .select(`
          *,
          customer:customers!inner(*),
          items:order_items(*)
        `, { count: 'exact' })
        .order("created_at", { ascending: false });

      if (branchId) {
        query = query.eq("branch_id", branchId);
      }

      // CRITICAL: Apply status filter - this is the most important filter
      if (filters?.status && filters.status !== "all") {
        // Double-check: ensure we're filtering by the exact status
        query = query.eq("status", filters.status);
        
        // DEBUG: Log the filter being applied (only in development)
        if (process.env.NODE_ENV === 'development') {
          console.log(`[useOrdersInfinite] Filtering by status: "${filters.status}"`);
        }
      }

      if (filters?.searchQuery) {
        // Search by invoice number or customer name/phone
        query = query.or(`invoice_number.ilike.%${filters.searchQuery}%,customer.name.ilike.%${filters.searchQuery}%,customer.phone.ilike.%${filters.searchQuery}%`);
      }

      if (filters?.dateRange) {
        query = query
          .gte("created_at", filters.dateRange.start.toISOString())
          .lte("created_at", filters.dateRange.end.toISOString());
      }

      const { data, error, count } = await query
        .range(pageParam * 10, (pageParam + 1) * 10 - 1);

      if (error) {
        console.error("Error fetching orders:", error);
        throw error;
      }

      // CRITICAL: Validate that returned data matches the filter
      // This catches cases where the database query might return wrong data
      if (filters?.status && filters.status !== "all" && data && data.length > 0) {
        const wrongStatusOrders = data.filter((order: any) => order.status !== filters.status);
        if (wrongStatusOrders.length > 0) {
          console.error(`[useOrdersInfinite] CRITICAL: Query filtered by status "${filters.status}" but returned ${wrongStatusOrders.length} orders with wrong status:`, 
            wrongStatusOrders.map((o: any) => ({ id: o.id, status: o.status, invoice: o.invoice_number }))
          );
          // Filter out wrong status orders before returning
          const filteredData = data.filter((order: any) => order.status === filters.status);
          return {
            data: filteredData as Order[],
            count: filteredData.length,
            nextPage: filteredData.length === 10 ? pageParam + 1 : undefined,
          };
        }
      }

      return {
        data: data as Order[],
        count: count || 0,
        nextPage: data.length === 10 ? pageParam + 1 : undefined,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    // CRITICAL: Always refetch on mount to avoid stale cache
    refetchOnMount: true,
    // CRITICAL: Don't use stale data - always fetch fresh
    staleTime: 0,
    // CRITICAL: Don't use cached data from different queries
    gcTime: 0, // Immediately garbage collect when unused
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
        
        console.error("Error fetching order:", JSON.stringify(errorDetails, null, 2));
        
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
 * Create a new rental order
 * 
 * IMPORTANT CALCULATION NOTES:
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
      // 1. Create or get customer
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

      // 2. Create order
      // NOTE: total_amount = rental amount only (subtotal + GST)
      //       security_deposit_amount is stored separately and NOT included in total_amount
      //       security_deposit_collected is automatically set to true when deposit is provided
      //       (deposit is collected at order creation time)
      const securityDepositAmount = data.securityDeposit || 0;
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .insert({
          customer_id: customerId,
          branch_id: data.branchId,
          staff_id: data.staffId,
          invoice_number: data.invoiceNumber, // Fallback: Pass generated ID. Trigger will overwrite if active.
          status: data.status,
          total_amount: data.totalAmount, // Rental amount only (subtotal + GST)
          subtotal: data.subtotal,
          gst_amount: data.gstAmount || 0,
          start_date: data.rentalStart.toISOString(),
          end_date: data.rentalEnd.toISOString(),
          start_datetime: data.rentalStart.toISOString(),
          end_datetime: data.rentalEnd.toISOString(),
          security_deposit_amount: securityDepositAmount, // Stored separately, NOT in total_amount
          security_deposit_collected: securityDepositAmount > 0 ? true : false, // Auto-collect when deposit is provided
          notes: data.notes,
        })
        .select()
        .single();

      if (orderError) {
        console.error("Supabase Order Creation Error:", orderError);
        throw orderError;
      }

      // 3. Create order items
      if (data.items.length > 0) {
        const { error: itemsError } = await supabase.from("order_items").insert(
          data.items.map((item) => ({
            order_id: order.id,
            product_name: item.product_name,
            quantity: item.quantity,
            price_per_day: item.price_per_day,
            days: item.days || 1, // Ensure days is set (DB requires it)
            line_total: item.line_total,
            photo_url: item.photo_url,
          }))
        );

        if (itemsError) throw itemsError;
      }

      return order;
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
      items
    }: {
      orderId: string;
      invoice_number: string;
      start_date: Date | string;
      end_date: Date | string;
      total_amount: number; // Rental amount only (subtotal + GST), NOT including security deposit
      subtotal: number;
      gst_amount: number;
      items: any[];
    }) => {
      // 1. Update order details
      // NOTE: total_amount = rental amount only, security deposit is NOT included
      const { data: order, error: orderError } = await supabase
        .from("orders")
        .update({
          invoice_number,
          start_date: new Date(start_date).toISOString(),
          end_date: new Date(end_date).toISOString(),
          start_datetime: new Date(start_date).toISOString(),
          end_datetime: new Date(end_date).toISOString(),
          total_amount, // Rental amount only (subtotal + GST)
          subtotal,
          gst_amount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", orderId)
        .select()
        .single();

      if (orderError) throw orderError;

      // 2. Update items (Delete and Re-insert)
      const { error: deleteError } = await supabase
        .from("order_items")
        .delete()
        .eq("order_id", orderId);

      if (deleteError) throw deleteError;

      // Insert new items
      if (items && items.length > 0) {
        const itemsToInsert = items.map((item) => ({
          order_id: orderId,
          product_name: item.product_name,
          photo_url: item.photo_url, // Maps to 'photo_url' in items array from draft
          quantity: item.quantity,
          price_per_day: item.price_per_day,
          days: item.days,
          line_total: item.line_total
        }));

        const { error: insertError } = await supabase
          .from("order_items")
          .insert(itemsToInsert);

        if (insertError) throw insertError;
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

export function useDeleteOrder() {
  const queryClient = useQueryClient();
  const supabase = createClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("orders").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      queryClient.invalidateQueries({ queryKey: ["completed-orders"] });
    },
  });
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
 * Refund security deposit (supports partial refunds)
 * Calculates refundable amount after deducting damages and late fees
 * Tracks cumulative refunded amount
 */
export function useRefundSecurityDeposit() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      orderId,
      amount
    }: {
      orderId: string;
      amount: number;
    }) => {
      // Fetch current order to validate refund
      const { data: order, error: fetchError } = await supabase
        .from("orders")
        .select("security_deposit_amount, security_deposit_refunded_amount, security_deposit_collected, damage_fee_total, late_fee, subtotal, total_amount, gst_amount")
        .eq("id", orderId)
        .single();

      if (fetchError) throw fetchError;
      if (!order) throw new Error("Order not found");

      // Validate deposit was collected
      if (!order.security_deposit_collected) {
        throw new Error("Cannot refund deposit that hasn't been collected");
      }

      const depositAmount = order.security_deposit_amount || 0;
      const alreadyRefunded = order.security_deposit_refunded_amount || 0;

      // Calculate remaining deposit to refund (deposit - already refunded)
      // NOTE: Security deposit is separate from rental charges, so we don't subtract rental/GST/damages/late fees
      const remainingDeposit = depositAmount - alreadyRefunded;

      // Validate refund amount
      if (amount <= 0) {
        throw new Error("Refund amount must be greater than 0");
      }

      // Validate that refund doesn't exceed remaining deposit
      if (amount > remainingDeposit + 0.01) { // Small epsilon for floating-point comparison
        throw new Error(`Cannot refund ₹${amount.toFixed(2)}. Maximum refundable amount is ₹${remainingDeposit.toFixed(2)}`);
      }

      // Calculate new refunded amount
      const newRefundedAmount = alreadyRefunded + amount;
      const isFullyRefunded = Math.abs(newRefundedAmount - depositAmount) < 0.01;

      // Update order
      const { data, error } = await supabase
        .from("orders")
        .update({
          security_deposit_refunded_amount: newRefundedAmount,
          security_deposit_refunded: isFullyRefunded,
          security_deposit_refund_date: new Date().toISOString(),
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
      total_amount
    }: {
      orderId: string;
      invoice_number: string;
      subtotal: number;
      gst_amount: number;
      total_amount: number;
    }) => {
      const { data: order, error } = await supabase
        .from("orders")
        .update({
          invoice_number,
          total_amount,
          subtotal,
          gst_amount,
          updated_at: new Date().toISOString(),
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
      status?: OrderStatus;
    }) => {
      let calcDamageFeeTotal = 0;
      let isLateReturn = false;

      // 1. Update items
      for (const item of itemReturns) {
        const itemUpdate: any = {
          return_status: item.returnStatus,
        };

        if (item.returned_quantity !== undefined) itemUpdate.returned_quantity = item.returned_quantity;
        if (item.actualReturnDate) itemUpdate.actual_return_date = item.actualReturnDate;

        if (item.damage_fee !== undefined) {
          itemUpdate.damage_fee = item.damage_fee;
          calcDamageFeeTotal += (item.damage_fee || 0);
        }
        if (item.damage_description !== undefined) itemUpdate.damage_description = item.damage_description;
        if (item.missing_note !== undefined) itemUpdate.missing_note = item.missing_note;
        if (item.late_return !== undefined) {
          itemUpdate.late_return = item.late_return;
          if (item.late_return) isLateReturn = true;
        }

        const { error } = await supabase
          .from("order_items")
          .update(itemUpdate)
          .eq("id", item.itemId);

        if (error) throw error;
      }

      // 2. Update order
      const orderUpdate: any = {};

      if (calcDamageFeeTotal > 0) orderUpdate.damage_fee_total = calcDamageFeeTotal;
      if (lateFee !== undefined) orderUpdate.late_fee = lateFee;
      if (isLateReturn) orderUpdate.late_returned = true;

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
    queryFn: async () => {
      let query = supabase
        .from("orders")
        .select(`
          *,
          customer:customers!inner(*),
          items:order_items(*)
        `, { count: 'exact' })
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
        console.error("Error fetching completed orders:", error);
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
