import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { Branch } from "@/lib/types";
import { getMainBranchId } from "@/lib/utils/branches";
import { validateBranchDeletion } from "@/domain/branches";

export function useBranches() {
  const supabase = createClient();

  return useQuery({
    queryKey: ["branches"],
    queryFn: async () => {
      // ⚡ Optimize query - only select needed fields
      const { data, error } = await supabase
        .from("branches")
        .select("id, name, address, phone, is_main, created_at")
        .order("name", { ascending: true });

      if (error) throw error;
      return (data || []) as Branch[];
    },
    // ⚡ Ultra-fast caching for instant navigation
    staleTime: 300000, // 5 minutes
    gcTime: 1800000, // 30 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: false, // ⚡ Use cached data instantly
    refetchOnReconnect: true,
    placeholderData: (previousData) => previousData, // ⚡ Optimistic UI
    retry: 1,
    retryDelay: 300, // ⚡ Faster retry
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
    // ⚡ Ultra-fast caching
    staleTime: 300000, // 5 minutes
    gcTime: 1800000, // 30 minutes
    refetchOnMount: false, // ⚡ Use cached data instantly
    placeholderData: (previousData) => previousData, // ⚡ Optimistic UI
    retry: 1,
    retryDelay: 300, // ⚡ Faster retry
  });
}

export function useDeleteBranch() {
  const supabase = createClient();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (branchId: string) => {
      // ✅ Use domain layer for business rules
      const mainBranchId = await getMainBranchId();
      await validateBranchDeletion(supabase, branchId, mainBranchId);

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

