import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Customer, Order } from "@/lib/types";
import { useRealtimeSubscription } from "@/lib/hooks/use-realtime-subscription";
import { calculateCustomerDues } from "@/domain/customers";

export interface CustomerWithDues extends Customer {
  due_amount: number;
}

export function useCustomers(searchQuery?: string, page: number = 1, pageSize: number = 20, enableRealtime: boolean = false, branchId?: string | null) {
  const supabase = createClient();

  // ✅ FIX: Move hook call outside conditional to comply with React rules of hooks
  // Pass null to disable subscription when not needed
  useRealtimeSubscription(enableRealtime ? "customers" : null);

  return useQuery({
    queryKey: ["customers", searchQuery, page, pageSize, branchId],
    queryFn: async () => {
      // Calculate pagination range
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      // ⚡ Optimize query - only select needed fields for better performance
      // ✅ FIX: Include branch_id in select (for data organization, not filtering)
      let customersQuery = supabase
        .from("customers")
        .select("id, name, phone, address, id_proof_type, id_proof_number, created_at, customer_number, is_active, email, branch_id", { count: "exact" })
        .order("created_at", { ascending: false });

      // ✅ FIX: Customers are shared across all branches - no branch filtering needed
      // All authenticated users (staff, branch admin, super admin) see all customers
      // The branch_id field is only for data organization, not access control
      // RLS policy ensures all authenticated users can view all customers
      // Branch filtering is disabled to show all customers regardless of branch
      // if (branchId) {
      //   customersQuery = customersQuery.eq("branch_id", branchId);
      // }

      // Apply search filter if provided, otherwise use server-side pagination
      if (searchQuery && searchQuery.trim()) {
        customersQuery = customersQuery
          .or(`name.ilike.%${searchQuery}%,phone.ilike.%${searchQuery}%`)
          .range(from, to);
      } else {
        // Use server-side pagination even when there's no search query
        // This ensures all customers are accessible, not just the first 1000
        customersQuery = customersQuery.range(from, to);
      }

      const { data: customers, error: customersError, count } = await customersQuery;

      if (customersError) {
        // Log error for debugging
        console.error("Error fetching customers:", customersError);
        console.error("Query params:", { searchQuery, page, pageSize, branchId });
        throw customersError;
      }
      
      // ✅ DEBUG: Log query results for troubleshooting
      if (process.env.NODE_ENV === 'development') {
        console.log("Customers query result:", {
          customersCount: customers?.length || 0,
          totalCount: count || 0,
          branchId,
          searchQuery,
          page,
          pageSize,
        });
      }
      
      // ✅ FIX: Handle case where query returns no results
      // This can happen if:
      // 1. No customers exist in the database
      // 2. RLS is filtering out all customers
      // 3. Branch filter is too restrictive
      if (!customers || customers.length === 0) {
        return {
          data: [] as CustomerWithDues[],
          total: count || 0, // Use count from query, not 0
          page,
          pageSize,
          totalPages: Math.ceil((count || 0) / pageSize),
        };
      }

      // Fetch pending orders for all customers to calculate dues - optimized batch query
      const customerIds = (customers as Customer[]).map((c) => c.id);

      // Only fetch orders if we have customers
      let duesMap = new Map<string, number>();
      if (customerIds.length > 0) {
        // ⚡ Only select needed fields for orders
        const { data: pendingOrders, error: ordersError } = await supabase
          .from("orders")
          .select("customer_id, total_amount") // ⚡ Removed status - not needed for calculation
          .in("customer_id", customerIds)
          .in("status", ["active", "pending_return"]);

        if (ordersError) throw ordersError;

        // Calculate dues using domain function
        if (pendingOrders && pendingOrders.length > 0) {
          duesMap = calculateCustomerDues(
            pendingOrders as Array<{ customer_id: string; total_amount: number; status: string }>
          );
        }
      }

      // Add due_amount to each customer - optimized single pass with pre-allocated array
      const customersWithDues: CustomerWithDues[] = new Array(customers.length);
      for (let i = 0; i < customers.length; i++) {
        const customer = customers[i] as Customer;
        customersWithDues[i] = {
          ...customer,
          due_amount: duesMap.get(customer.id) || 0,
        } as CustomerWithDues;
      }

      return {
        data: customersWithDues,
        total: count || 0,
        page,
        pageSize,
        totalPages: searchQuery ? Math.ceil((count || 0) / pageSize) : Math.ceil((count || 0) / pageSize),
      };
    },
    // ⚡ Ultra-fast caching for instant navigation
    staleTime: 300000, // 5 minutes - longer cache
    gcTime: 1800000, // 30 minutes - keep in cache much longer
    refetchOnWindowFocus: false, // Disable refetch on focus for better performance
    refetchInterval: false, // Disable interval refetch
    refetchOnMount: false, // ⚡ Use cached data instantly
    refetchOnReconnect: true, // Refetch on reconnect to catch missed updates
    placeholderData: (previousData) => previousData, // ⚡ Optimistic UI - show previous data instantly
    retry: 1, // Retry once on failure
    retryDelay: 300, // ⚡ Faster retry (300ms)
  });
}

export function useCustomer(customerId: string) {
  const supabase = createClient();

  // Set up real-time subscription for customer updates
  useRealtimeSubscription("customers");

  return useQuery({
    queryKey: ["customer", customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("*")
        .eq("id", customerId)
        .single();

      if (error) throw error;
      return data as Customer;
    },
    enabled: !!customerId,
  });
}

export function useCustomerOrders(customerId: string) {
  const supabase = createClient();

  // Set up real-time subscription for customer orders
  useRealtimeSubscription("orders");

  return useQuery({
    queryKey: ["customer-orders", customerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select("*, branch:branches(*), staff:profiles(*)")
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as Order[];
    },
    enabled: !!customerId,
  });
}

export function useUpdateCustomer() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      customerId,
      updates,
    }: {
      customerId: string;
      updates: Partial<Customer>;
    }) => {
      /**
       * Type assertion needed due to Supabase type generation limitations.
       * Supabase's generated types don't always match the actual database schema,
       * especially for partial updates. This is a known limitation and may be
       * resolved in future Supabase SDK versions.
       * 
       * @see https://github.com/supabase/supabase-js/issues/576
       */
      const { data, error } = await (supabase
        .from("customers") as any)
        .update(updates)
        .eq("id", customerId)
        .select()
        .single();

      if (error) throw error;
      return data as Customer;
    },
    onSuccess: (_, variables) => {
      // Invalidate all customer-related queries
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer", variables.customerId] });
      // Also invalidate orders since customer changes affect order display
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useCreateCustomer() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (customerData: {
      name: string;
      phone: string;
      address?: string | null;
      id_proof_type?: "aadhar" | "passport" | "voter" | "others" | null;
      id_proof_number?: string | null;
      id_proof_front_url?: string | null;
      id_proof_back_url?: string | null;
    }) => {
      /**
       * Type assertion needed due to Supabase type generation limitations.
       * See update mutation above for details.
       */
      const { data, error } = await (supabase
        .from("customers") as any)
        .insert({
          name: customerData.name.trim(),
          phone: customerData.phone.trim(),
          address: customerData.address?.trim() || null,
          id_proof_type: customerData.id_proof_type || null,
          id_proof_number: customerData.id_proof_number?.trim() || null,
          id_proof_front_url: customerData.id_proof_front_url || null,
          id_proof_back_url: customerData.id_proof_back_url || null,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Customer;
    },
    onSuccess: () => {
      // Invalidate all customer-related queries
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer"] });
      // Also invalidate orders since new customer may have orders
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useDeleteCustomer() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (customerId: string) => {
      const { error } = await supabase
        .from("customers")
        .delete()
        .eq("id", customerId);

      if (error) throw error;
    },
    onSuccess: () => {
      // Invalidate all customer-related queries
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer"] });
      // Also invalidate orders since customer deletion affects orders
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

export function useToggleCustomerActive() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      customerId,
      isActive,
    }: {
      customerId: string;
      isActive: boolean;
    }) => {
      const { data, error } = await (supabase
        .from("customers") as any)
        .update({ is_active: isActive })
        .eq("id", customerId)
        .select()
        .single();

      if (error) throw error;
      return data as Customer;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["customer", variables.customerId] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

