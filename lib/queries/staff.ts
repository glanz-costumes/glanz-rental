import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { User, UserRole } from "@/lib/types";

export function useStaff(branchId?: string | null) {
  const supabase = createClient();

  return useQuery({
    queryKey: ["staff", branchId],
    queryFn: async () => {
      // ✅ FIX: Simplified query - fetch all profiles and let RLS handle access control
      // Then filter client-side if branchId is provided (similar to customers query pattern)
      let query = supabase
        .from("profiles")
        .select("*, branch:branches(*)")
        .order("full_name", { ascending: true });

      // Execute query first (RLS will filter based on user's role)
      const { data, error } = await query;

      if (error) {
        console.error("❌ Error fetching staff:", error);
        console.error("Error details:", {
          message: error.message,
          details: error.details,
          hint: error.hint,
          branchId,
          code: error.code
        });

        // Check if it's an RLS policy error
        if (error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('RLS')) {
          console.error("🔒 RLS Policy Error Detected!");
          console.error("Please run the RLS migration: migrations/fix-staff-rls-simple-direct.sql");
          console.error("This migration allows all authenticated users to view all profiles.");
        }

        throw error;
      }

      // ✅ DEBUG: Log raw data from database
      if (process.env.NODE_ENV === 'development') {
        console.log("Raw staff data from database:", {
          totalCount: data?.length || 0,
          branchId,
          staff: (data || []).map((s: any) => ({
            id: s.id,
            name: s.full_name,
            role: s.role,
            branch_id: s.branch_id,
            is_active: s.is_active
          }))
        });
      }

      // ✅ FIX: For staff management, super admin should see ALL staff regardless of branch selection
      // Branch filtering is only for orders/data, not for staff management
      // Return all staff without client-side filtering
      let filteredData: any[] = (data || []) as any[];

      // Note: We don't filter by branchId for staff because:
      // 1. Super admin should see all staff regardless of selected branch
      // 2. Branch admin/staff will only see their branch staff due to RLS policies
      // 3. Branch selection is for filtering orders/data, not staff

      // Log for debugging (only in development)
      if (process.env.NODE_ENV === 'development') {
        console.log(`After filtering: ${filteredData.length} staff members`, {
          branchId,
          totalCount: data?.length || 0,
          filteredCount: filteredData.length,
          staff: filteredData.map((s: any) => ({ id: s.id, name: s.full_name, role: s.role, branch_id: s.branch_id }))
        });
      }

      return filteredData as User[];
    },
    enabled: true,
    // ⚡ Ultra-fast caching for instant navigation
    staleTime: 300000, // 5 minutes - longer cache
    gcTime: 1800000, // 30 minutes - keep in cache much longer
    refetchOnWindowFocus: false,
    refetchOnMount: true, // ✅ FIX: Changed to true to ensure fresh data on mount
    refetchOnReconnect: true,
    placeholderData: (previousData) => previousData, // ⚡ Optimistic UI
    retry: 1,
    retryDelay: 300, // ⚡ Faster retry
  });
}

export function useCreateStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (staffData: {
      email: string;
      password: string;
      full_name: string;
      phone: string;
      role: UserRole;
      branch_id: string;
      username: string;
    }) => {
      // Use API route that has service role access
      const response = await fetch("/api/staff/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(staffData),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create staff member");
      }

      const { data } = await response.json();
      return data as User;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
    },
  });
}

export function useUpdateStaff() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: {
      id: string;
      full_name?: string;
      phone?: string;
      role?: UserRole;
      branch_id?: string;
      is_active?: boolean;
    }) => {
      console.log("📝 useUpdateStaff: Starting update", { id, updates });

      // Remove undefined values to avoid overwriting with null
      const cleanUpdates: Record<string, any> = {};
      for (const [key, value] of Object.entries(updates)) {
        if (value !== undefined) {
          cleanUpdates[key] = value;
        }
      }

      console.log("📝 useUpdateStaff: Clean updates", { id, cleanUpdates });

      // Update and return in one query (no extra fetch needed)
      const { data, error } = await (supabase
        .from("profiles") as any)
        .update(cleanUpdates)
        .eq("id", id)
        .select("*, branch:branches(*)")
        .maybeSingle(); // Use maybeSingle for super admins with NULL branch

      console.log("📝 useUpdateStaff: Supabase response", { data, error, id });

      if (error) {
        console.error("❌ useUpdateStaff: Supabase error", error);
        throw error;
      }

      // ✅ FIX: Check if data is null - means update didn't affect any rows (RLS issue)
      if (!data) {
        console.error("❌ useUpdateStaff: No data returned - update may have failed due to RLS policies");
        throw new Error("Failed to update staff member. Please check permissions.");
      }

      console.log("✅ useUpdateStaff: Update successful", { data });
      return data as User;
    },
    onMutate: (variables) => {
      console.log("🔄 useUpdateStaff: Mutation started", { variables });
    },
    onSuccess: (updatedStaff, variables) => {
      console.log("✅ useUpdateStaff: onSuccess called", { updatedStaff, variables });
      // Optimistically update the cache immediately
      // Update staff list cache
      queryClient.setQueriesData<User[]>(
        { queryKey: ["staff"] },
        (oldData) => {
          if (!oldData) return oldData;
          return oldData.map((staff) =>
            staff.id === variables.id ? { ...staff, ...updatedStaff } : staff
          );
        }
      );

      // Update individual staff member cache
      queryClient.setQueryData(["staff-member", variables.id], updatedStaff);

      // Invalidate in background (non-blocking)
      queryClient.invalidateQueries({ queryKey: ["staff"], exact: false });
    },
    onError: (error, variables) => {
      console.error("❌ useUpdateStaff: onError called", { error, variables });
    },
  });
}

export function useDeleteStaff() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (staffId: string) => {
      // Use API route that has service role access
      const response = await fetch("/api/staff/delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ staffId }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete staff member");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-member"] });
    },
  });
}

export function useStaffMember(staffId: string) {
  const supabase = createClient();

  return useQuery({
    queryKey: ["staff-member", staffId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*, branch:branches(*)")
        .eq("id", staffId)
        .single();

      if (error) throw error;
      return data as User;
    },
    enabled: !!staffId,
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
  });
}

export function useToggleStaffActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      staffId,
      isActive,
    }: {
      staffId: string;
      isActive: boolean;
    }) => {
      // Use API route that has service role access
      const response = await fetch("/api/staff/toggle-active", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ staffId, isActive }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to toggle staff member status");
      }

      const { data } = await response.json();
      return data as User;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["staff"] });
      queryClient.invalidateQueries({ queryKey: ["staff-member"] });
    },
  });
}

