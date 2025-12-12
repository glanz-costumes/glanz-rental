import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { User, UserRole } from "@/lib/types";

export function useStaff(branchId?: string | null) {
  const supabase = createClient();

  return useQuery({
    queryKey: ["staff", branchId],
    queryFn: async () => {
      let query = supabase
        .from("profiles")
        .select("*, branch:branches(*)")
        .order("full_name", { ascending: true });

      // Filter by branch if provided
      // ✅ FIX: Filter by branch if provided, but always include super admins
      if (branchId) {
        // Show staff from this branch OR super admins (who have NULL branch_id)
        query = query.or(`branch_id.eq.${branchId},role.eq.super_admin`);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as User[];
    },
    enabled: true,
    // ⚡ Ultra-fast caching for instant navigation
    staleTime: 300000, // 5 minutes - longer cache
    gcTime: 1800000, // 30 minutes - keep in cache much longer
    refetchOnWindowFocus: false,
    refetchOnMount: false, // ⚡ Use cached data instantly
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
      // Update and return in one query (no extra fetch needed)
      const { data, error } = await (supabase
        .from("profiles") as any)
        .update(updates)
        .eq("id", id)
        .select("*, branch:branches(*)")
        .maybeSingle(); // ✅ FIX: Use maybeSingle for super admins with NULL branch

      if (error) throw error;
      return data as User;
    },
    onSuccess: (updatedStaff, variables) => {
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

