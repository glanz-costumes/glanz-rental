"use client";

/**
 * Edit Branch Page
 * 
 * Page for editing an existing branch location.
 * Uses the reusable BranchForm component with react-hook-form + zod validation.
 * Includes delete functionality with confirmation dialog.
 * 
 * @module app/(dashboard)/branches/[id]/edit/page
 */

import { useParams, useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { PageNavbar } from "@/components/layout/page-navbar";
import { useBranch, useUpdateBranch, useDeleteBranch } from "@/lib/queries/branches";
import { useToast } from "@/components/ui/toast";
import { RouteGuard } from "@/components/auth/route-guard";
import { PageContainer, DeleteConfirmationDialog, LoadingState, ErrorState } from "@/components/shared";
import { BranchForm } from "@/components/branches/branch-form";
import { handleApiError, logError } from "@/lib/utils/error-handler";
import type { BranchFormData } from "@/lib/types/branches";

export default function EditBranchPage() {
  const params = useParams();
  const router = useRouter();
  const branchId = params.id as string;
  const { showToast } = useToast();
  
  const { data: branch, isLoading, error } = useBranch(branchId);
  const updateBranchMutation = useUpdateBranch();
  const deleteBranchMutation = useDeleteBranch();

  /**
   * Handles branch update with error handling
   */
  const handleUpdate = useCallback(
    async (data: BranchFormData) => {
      try {
        await updateBranchMutation.mutateAsync({
          id: branchId,
          name: data.name,
          address: data.address,
          phone: data.phone,
        });
        showToast("Branch updated successfully", "success");
        router.push("/branches");
      } catch (error) {
        const errorMessage = handleApiError(error, { operation: "updateBranch" });
        logError(error, { context: "EditBranchPage", operation: "updateBranch" });
        showToast(errorMessage, "error");
        throw error; // Re-throw for form to handle
      }
    },
    [branchId, updateBranchMutation, showToast, router]
  );

  /**
   * Handles branch deletion with error handling
   */
  const handleDelete = useCallback(async () => {
    try {
      await deleteBranchMutation.mutateAsync(branchId);
      showToast("Branch deleted successfully", "success");
      router.push("/branches");
    } catch (error) {
      const errorMessage = handleApiError(error, { operation: "deleteBranch" });
      logError(error, { context: "EditBranchPage", operation: "deleteBranch" });
      showToast(errorMessage, "error");
    }
  }, [branchId, deleteBranchMutation, showToast, router]);


  // Loading state
  if (isLoading) {
    return (
      <RouteGuard allowedRoles={["super_admin"]} redirectTo="/orders">
        <PageContainer className="pb-24" maxWidth="2xl">
          <PageNavbar title="Edit Branch" backHref="/branches" />
          <LoadingState message="Loading branch..." />
        </PageContainer>
      </RouteGuard>
    );
  }

  // Error state
  if (error || !branch) {
    return (
      <RouteGuard allowedRoles={["super_admin"]} redirectTo="/orders">
        <PageContainer className="pb-24" maxWidth="2xl">
          <PageNavbar title="Edit Branch" backHref="/branches" />
          <ErrorState 
            message="Failed to load branch"
            onRetry={() => router.push("/branches")}
          />
        </PageContainer>
      </RouteGuard>
    );
  }

  return (
    <RouteGuard allowedRoles={["super_admin"]} redirectTo="/orders">
      <PageContainer className="pb-24" maxWidth="2xl">
        <PageNavbar title="Edit Branch" backHref="/branches" />
        
        <div className="max-w-2xl mx-auto">
          <BranchForm
            mode="edit"
            initialData={branch}
            onSubmit={handleUpdate}
            onDelete={handleDelete}
            isLoading={updateBranchMutation.isPending}
            isDeleting={deleteBranchMutation.isPending}
            onCancel={() => router.push("/branches")}
          />
        </div>
      </PageContainer>
    </RouteGuard>
  );
}
