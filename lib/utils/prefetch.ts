import { QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Customer, User, Branch } from "@/lib/types";

/**
 * ⚡ Prefetch customer data for instant navigation
 */
export async function prefetchCustomer(customerId: string, queryClient: QueryClient) {
  const supabase = createClient();
  
  await queryClient.prefetchQuery({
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
    staleTime: 300000, // 5 minutes
  });
}

/**
 * ⚡ Prefetch customers list for instant navigation
 */
export async function prefetchCustomers(queryClient: QueryClient) {
  const supabase = createClient();
  
  await queryClient.prefetchQuery({
    queryKey: ["customers", undefined, 1, 25],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("customers")
        .select("id, name, phone, address, id_proof_type, created_at, customer_number, is_active", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(0, 24);
      
      if (error) throw error;
      return { 
        data: (data || []) as Customer[], 
        total: count || 0,
        page: 1,
        pageSize: 25,
        totalPages: Math.ceil((count || 0) / 25),
      };
    },
    staleTime: 300000, // 5 minutes
  });
}

/**
 * ⚡ Prefetch staff list for instant navigation
 */
export async function prefetchStaff(branchId: string | null, queryClient: QueryClient) {
  const supabase = createClient();
  
  await queryClient.prefetchQuery({
    queryKey: ["staff", branchId],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select("id, full_name, phone, role, branch_id, is_active, username, created_at, branch:branches(*)")
        .order("full_name", { ascending: true });

      if (branchId) {
        query = query.or(`branch_id.eq.${branchId},role.eq.super_admin`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as User[];
    },
    staleTime: 300000, // 5 minutes
  });
}

/**
 * ⚡ Prefetch branches list for instant navigation
 */
export async function prefetchBranches(queryClient: QueryClient) {
  const supabase = createClient();
  
  await queryClient.prefetchQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("id, name, address, phone, is_main, created_at")
        .order("name", { ascending: true });
      
      if (error) throw error;
      return (data || []) as Branch[];
    },
    staleTime: 300000, // 5 minutes
  });
}

