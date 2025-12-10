"use client";

/**
 * New Branch Page
 * 
 * Page for creating a new branch location.
 * Uses the reusable BranchForm component with react-hook-form + zod validation.
 * 
 * @module app/(dashboard)/branches/new/page
 */

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/shared";
import { BranchForm } from "@/components/branches/branch-form";
import { useCreateBranch } from "@/lib/queries/branches";
import { useToast } from "@/components/ui/toast";
import { RouteGuard } from "@/components/auth/route-guard";
import { PageNavbar } from "@/components/layout/page-navbar";
import { handleApiError, logError } from "@/lib/utils/error-handler";
import type { BranchFormData } from "@/lib/types/branches";

export default function NewBranchPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const createBranchMutation = useCreateBranch();

  /**
   * Handles branch creation with error handling
   */
  const handleCreate = useCallback(
    async (data: BranchFormData) => {
      try {
        await createBranchMutation.mutateAsync({
          name: data.name,
          address: data.address,
          phone: data.phone,
        });

        showToast("Branch created successfully!", "success");
        router.push("/branches");
      } catch (error) {
        const errorMessage = handleApiError(error, { operation: "createBranch" });
        logError(error, { context: "NewBranchPage", operation: "createBranch" });
        showToast(errorMessage, "error");
        throw error; // Re-throw for form to handle
      }
    },
    [createBranchMutation, showToast, router]
  );

  return (
    <RouteGuard allowedRoles={["super_admin"]} redirectTo="/orders">
      <PageContainer className="pb-24" maxWidth="2xl">
        <PageNavbar
          title="New Branch"
          subtitle="Create a new branch"
          backHref="/branches"
        />

        <div className="max-w-2xl mx-auto">
          <BranchForm
            mode="create"
            onSubmit={handleCreate}
            isLoading={createBranchMutation.isPending}
            onCancel={() => router.back()}
          />
        </div>
      </PageContainer>
    </RouteGuard>
  );
}

