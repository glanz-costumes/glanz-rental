"use client";

import { useParams, useRouter } from "next/navigation";
import { useStaffMember, useUpdateStaff, useDeleteStaff } from "@/lib/queries/staff";
import { useBranches } from "@/lib/queries/branches";
import { useUserStore } from "@/lib/stores/useUserStore";
import { useToast } from "@/components/ui/toast";
import { RouteGuard } from "@/components/auth/route-guard";
import { PageNavbar } from "@/components/layout/page-navbar";
import { StaffForm } from "@/components/staff/staff-form";
import { LoadingState } from "@/components/shared";
import { Card } from "@/components/ui/card";
import { handleApiError } from "@/lib/utils/error-handler";
import { getStaffDeletionErrorMessage } from "@/domain/staff";
import { useMemo } from "react";
import type { StaffFormData } from "@/lib/types/staff";

/**
 * Edit Staff Page
 * 
 * Page for editing an existing staff member with form validation and role-based restrictions.
 * 
 * @module app/(dashboard)/staff/[id]/edit/page
 */
export default function EditStaffPage() {
  const params = useParams();
  const router = useRouter();
  const staffId = params.id as string;
  const { showToast } = useToast();
  const { user } = useUserStore();

  const { data: staff, isLoading } = useStaffMember(staffId);
  const { data: branches } = useBranches();
  const updateStaffMutation = useUpdateStaff();
  const deleteStaffMutation = useDeleteStaff();

  // Filter available branches based on user role
  const availableBranches = useMemo(() => {
    if (!branches) return [];
    if (user?.role === "super_admin") return branches;
    if (user?.role === "branch_admin") {
      return branches.filter((branch) => branch.id === user.branch_id);
    }
    return [];
  }, [branches, user?.role, user?.branch_id]);

  /**
   * Handle staff update
   */
  const handleUpdate = async (data: StaffFormData) => {
    try {
      await updateStaffMutation.mutateAsync({
        id: staffId,
        full_name: data.full_name,
        phone: data.phone || "",
        role: data.role,
        branch_id: data.role === "super_admin" ? undefined : data.branch_id,
      });

      showToast("Staff member updated successfully", "success");
      router.push("/staff");
    } catch (error: unknown) {
      const message = handleApiError(error, { operation: "updateStaff" });
      showToast(message, "error");
      throw error; // Re-throw for form to handle
    }
  };

  /**
   * Handle staff deletion
   */
  const handleDelete = async () => {
    if (!staff) return;
    
    const errorMessage = getStaffDeletionErrorMessage(staff);
    if (errorMessage) {
      showToast(errorMessage, "error");
      return;
    }

    try {
      await deleteStaffMutation.mutateAsync(staffId);
      showToast("Staff member deleted successfully", "success");
      router.push("/staff");
    } catch (error: unknown) {
      const message = handleApiError(error, { operation: "deleteStaff" });
      showToast(message, "error");
      throw error; // Re-throw for dialog to handle
    }
  };

  if (isLoading || !staff) {
    return (
      <RouteGuard allowedRoles={["super_admin", "branch_admin"]} redirectTo="/orders">
        <div className="min-h-screen bg-[#f7f9fb] pb-24">
          <PageNavbar title="Edit Staff" backHref="/staff" />
          <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto">
            <Card className="p-8">
              <LoadingState message="Loading staff member..." />
            </Card>
          </div>
        </div>
      </RouteGuard>
    );
  }

  return (
    <RouteGuard allowedRoles={["super_admin", "branch_admin"]} redirectTo="/orders">
      <div className="min-h-screen bg-[#f7f9fb] pb-24">
        <PageNavbar title="Edit Staff" backHref="/staff" />

        <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto">
          <StaffForm
            mode="edit"
            initialData={staff}
            onSubmit={handleUpdate}
            onDelete={handleDelete}
            isLoading={updateStaffMutation.isPending}
            isDeleting={deleteStaffMutation.isPending}
            onCancel={() => router.push("/staff")}
            availableBranches={availableBranches}
            currentUser={user}
          />
        </div>
      </div>
    </RouteGuard>
  );
}
