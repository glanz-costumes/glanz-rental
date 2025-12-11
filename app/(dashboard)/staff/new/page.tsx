"use client";

import { useRouter } from "next/navigation";
import { useCreateStaff } from "@/lib/queries/staff";
import { useUserStore } from "@/lib/stores/useUserStore";
import { useToast } from "@/components/ui/toast";
import { RouteGuard } from "@/components/auth/route-guard";
import { PageNavbar } from "@/components/layout/page-navbar";
import { useBranches } from "@/lib/queries/branches";
import { StaffForm } from "@/components/staff/staff-form";
import { handleApiError } from "@/lib/utils/error-handler";
import { useMemo } from "react";
import type { StaffFormData } from "@/lib/types/staff";

/**
 * Create Staff Page
 * 
 * Page for creating a new staff member with form validation and role-based restrictions.
 * 
 * @module app/(dashboard)/staff/new/page
 */
export default function NewStaffPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useUserStore();
  const createStaffMutation = useCreateStaff();
  const { data: branches, isLoading: branchesLoading } = useBranches();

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
   * Handle staff creation
   */
  const handleCreate = async (data: StaffFormData) => {
    try {
      await createStaffMutation.mutateAsync({
        email: data.email,
        password: data.password!,
        full_name: data.full_name,
        phone: data.phone || "",
        role: data.role,
        branch_id: data.branch_id || "",
        username: data.username || data.email,
      });

      showToast("Staff member created successfully!", "success");
      router.push("/staff");
    } catch (error: unknown) {
      const message = handleApiError(error, { operation: "createStaff" });
      showToast(message, "error");
      throw error; // Re-throw for form to handle
    }
  };

  return (
    <RouteGuard allowedRoles={["super_admin", "branch_admin"]} redirectTo="/orders">
      <div className="min-h-screen bg-[#f7f9fb] pb-24">
        <PageNavbar
          title="New Staff"
          subtitle="Add a new staff member"
          backHref="/staff"
        />

        <div className="p-4 md:p-6 max-w-2xl mx-auto">
          <StaffForm
            mode="create"
            onSubmit={handleCreate}
            isLoading={createStaffMutation.isPending}
            onCancel={() => router.back()}
            availableBranches={availableBranches}
            currentUser={user}
          />
        </div>
      </div>
    </RouteGuard>
  );
}
