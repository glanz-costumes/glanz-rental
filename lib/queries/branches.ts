import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Branch } from "@/lib/types";
import { getMainBranchId } from "@/lib/utils/branches";

export function useBranches() {
  const supabase = createClient();

  return useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .order("name", { ascending: true });

      if (error) throw error;
      return (data || []) as Branch[];
    },
  });
}

export function useCreateBranch() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (branchData: { name: string; address: string; phone?: string }) => {
      const { data, error } = await (supabase
        .from("branches") as any)
        .insert([branchData])
        .select()
        .single();

      if (error) throw error;
      return data as Branch;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branches"] });
    },
  });
}

export function useUpdateBranch() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: {
      id: string;
      name?: string;
      address?: string;
      phone?: string;
    }) => {
      const { data, error } = await (supabase
        .from("branches") as any)
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data as Branch;
    },
    onSuccess: (updatedBranch, variables) => {
      // Optimistically update the cache immediately
      // Update branches list cache
      queryClient.setQueriesData<Branch[]>(
        { queryKey: ["branches"] },
        (oldData) => {
          if (!oldData) return oldData;
          return oldData.map((branch) =>
            branch.id === variables.id ? { ...branch, ...updatedBranch } : branch
          );
        }
      );

      // Update individual branch cache
      queryClient.setQueryData(["branch", variables.id], updatedBranch);

      // Invalidate in background (non-blocking)
      queryClient.invalidateQueries({ queryKey: ["branches"], exact: false });
      queryClient.invalidateQueries({ queryKey: ["branch"], exact: false });
    },
  });
}

export function useBranch(branchId: string) {
  const supabase = createClient();

  return useQuery({
    queryKey: ["branch", branchId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("branches")
        .select("*")
        .eq("id", branchId)
        .single();

      if (error) throw error;
      return data as Branch;
    },
    enabled: !!branchId,
    staleTime: 30000, // Cache for 30 seconds
    gcTime: 300000, // Keep in cache for 5 minutes
  });
}

export function useDeleteBranch() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (branchId: string) => {
      // ✅ FIX: Prevent deletion of main branch
      const mainBranchId = await getMainBranchId();
      if (mainBranchId === branchId) {
        throw new Error("Cannot delete the main branch. This is the default branch and cannot be removed.");
      }

      // Check for orders first
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select("id")
        .eq("branch_id", branchId)
        .limit(1);

      if (ordersError) throw ordersError;

      if (orders && orders.length > 0) {
        throw new Error("Cannot delete branch with existing orders. Please delete or reassign orders first.");
      }

      // Delete branch (staff.branch_id will be set to NULL automatically via ON DELETE SET NULL)
      const { error } = await supabase
        .from("branches")
        .delete()
        .eq("id", branchId);

      if (error) throw error;
    },
    onSuccess: () => {
      // ✅ OPTIMIZED: Only invalidate necessary queries
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      // Only invalidate staff if we need to - can be done conditionally or removed if not needed immediately
      // queryClient.invalidateQueries({ queryKey: ["staff"] }); // Comment out if causing performance issues
    },
  });
}

export function useToggleBranchActive() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      branchId,
      isActive,
    }: {
      branchId: string;
      isActive: boolean;
    }) => {
      const { data, error } = await (supabase
        .from("branches") as any)
        .update({ is_active: isActive })
        .eq("id", branchId)
        .select()
        .single();

      if (error) throw error;
      return data as Branch;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branch"] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
  });
}

/**
 * Set a branch as the main branch
 * Only one branch can be main at a time - this will unset the current main branch
 */
export function useSetMainBranch() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (branchId: string) => {
      // Step 1: Clear is_main from all branches
      const { error: clearError } = await (supabase
        .from("branches") as any)
        .update({ is_main: false })
        .neq("id", branchId); // Exclude the branch we're setting as main

      if (clearError) throw clearError;

      // Step 2: Set the selected branch as main
      const { data, error } = await (supabase
        .from("branches") as any)
        .update({ is_main: true })
        .eq("id", branchId)
        .select()
        .single();

      if (error) throw error;
      return data as Branch;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branch"] });
    },
  });
}

