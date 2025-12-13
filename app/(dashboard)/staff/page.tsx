"use client";

import { useUserStore } from "@/lib/stores/useUserStore";
import { UserCog } from "lucide-react";
import { 
  PageHeader, 
  EmptyState, 
  ActionButton, 
  LoadingState, 
  ErrorState,
  DeleteConfirmationDialog,
  PageContainer,
} from "@/components/shared";
import { FloatingActionButton } from "@/components/layout/floating-action-button";
import { useStaff, useDeleteStaff, useToggleStaffActive } from "@/lib/queries/staff";
import { StaffCard } from "@/components/staff/staff-card";
import { canEditStaff, canDeleteStaff, canToggleActive } from "@/lib/utils/staff";
import { getStaffDeletionErrorMessage, getStaffDeactivationErrorMessage } from "@/domain/staff";
import { handleApiError } from "@/lib/utils/error-handler";
import Link from "next/link";
import { RouteGuard } from "@/components/auth/route-guard";
import { useToast } from "@/components/ui/toast";
import { useState, useCallback, useMemo, memo } from "react";
import type { User } from "@/lib/types";

/**
 * Staff Management Page
 * 
 * Displays all staff members in a grid layout with role-based filtering.
 * Super admins see all staff, branch admins see only their branch staff.
 * 
 * @module app/(dashboard)/staff/page
 */
export default function StaffPage() {
  const { user } = useUserStore();
  const { showToast } = useToast();
  
  // ✅ FIX: For staff management, super admin should see ALL staff regardless of branch selection
  // Pass null to show all staff (branch filtering is handled by RLS for branch admin/staff)
  // Branch selection is for filtering orders/data, not staff management
  const { data: staff, isLoading, error } = useStaff(null);
  const deleteStaffMutation = useDeleteStaff();
  const toggleActiveMutation = useToggleStaffActive();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState<User | null>(null);
  const [staffTogglingActive, setStaffTogglingActive] = useState<string | null>(null);

  /**
   * Handle delete button click
   */
  const handleDeleteClick = useCallback((member: User) => {
    const errorMessage = getStaffDeletionErrorMessage(member);
    if (errorMessage) {
      showToast(errorMessage, "error");
      return;
    }
    setStaffToDelete(member);
    setShowDeleteDialog(true);
  }, [showToast]);

  /**
   * Handle delete confirmation
   */
  const handleDelete = useCallback(async () => {
    if (!staffToDelete) return;

    try {
      await deleteStaffMutation.mutateAsync(staffToDelete.id);
      showToast("Staff member deleted successfully", "success");
      setShowDeleteDialog(false);
      setStaffToDelete(null);
    } catch (error: unknown) {
      const message = handleApiError(error, { operation: "deleteStaff" });
      showToast(message, "error");
    }
  }, [staffToDelete, deleteStaffMutation, showToast]);

  /**
   * Handle toggle active/inactive
   */
  const handleToggleActive = useCallback(async (member: User) => {
    const errorMessage = getStaffDeactivationErrorMessage(member);
    if (errorMessage) {
      showToast(errorMessage, "error");
      return;
    }

    const newStatus = !(member.is_active !== false); // Toggle: if active, make inactive, vice versa
    setStaffTogglingActive(member.id);

    try {
      await toggleActiveMutation.mutateAsync({
        staffId: member.id,
        isActive: newStatus,
      });
      showToast(
        `Staff member ${newStatus ? "activated" : "deactivated"} successfully`,
        "success"
      );
    } catch (error: unknown) {
      const message = handleApiError(error, { operation: "toggleStaffActive" });
      showToast(message, "error");
    } finally {
      setStaffTogglingActive(null);
    }
  }, [toggleActiveMutation, showToast]);

  /**
   * Delete dialog description memoized for performance
   */
  const deleteDialogDescription = useMemo(
    () => (
      <>
        Are you sure you want to delete "{staffToDelete?.full_name}"? This action cannot be undone.
        <br /><br />
        <strong className="text-red-600">Warning:</strong> This will permanently delete the staff member's account.
        If they have existing orders, deletion will be prevented to maintain data integrity.
      </>
    ),
    [staffToDelete?.full_name]
  );

  return (
    <RouteGuard allowedRoles={["super_admin", "branch_admin"]} redirectTo="/orders">
      <PageContainer className="pb-24">
        <PageHeader
          title="Staff Management"
          description={staff ? `${staff.length} staff member${staff.length !== 1 ? "s" : ""}` : undefined}
          actions={
            <Link href="/staff/new" className="hidden md:flex">
              <ActionButton label="Add Staff" onClick={() => {}} />
            </Link>
          }
        />

        <div className="mt-6">
          {isLoading ? (
            <LoadingState message="Loading staff..." variant="cards" />
          ) : error ? (
            <ErrorState 
              title="Failed to load staff"
              message={
                error instanceof Error && error.message.includes('RLS')
                  ? `${error.message}. Row Level Security (RLS) policy may be blocking access. Please run the RLS migration in Supabase SQL Editor.`
                  : error instanceof Error 
                    ? `${error.message}. Please check your browser console for more details.`
                    : "Unknown error occurred. Please check your browser console for more details."
              }
            />
          ) : !staff || staff.length === 0 ? (
            <EmptyState
              icon={<UserCog className="h-16 w-16" />}
              title="No staff members yet"
              description="Add your first staff member to get started"
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {staff.map((member) => {
                const canEdit = canEditStaff(user, member);
                const canDelete = canDeleteStaff(user, member);
                const canToggle = canToggleActive(user, member);
                
                return (
                  <StaffCard
                    key={member.id}
                    member={member}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    canToggleActive={canToggle}
                    onEdit={() => {}} // Handled by Link in StaffCard
                    onDelete={handleDeleteClick}
                    onToggleActive={handleToggleActive}
                    isDeleting={deleteStaffMutation.isPending && staffToDelete?.id === member.id}
                    isTogglingActive={toggleActiveMutation.isPending && staffTogglingActive === member.id}
                  />
                );
              })}
            </div>
          )}
        </div>

        <FloatingActionButton href="/staff/new" label="Add Staff" />

        {/* Delete Confirmation Dialog */}
        <DeleteConfirmationDialog
          open={showDeleteDialog}
          onOpenChange={setShowDeleteDialog}
          title="Delete Staff Member"
          description={deleteDialogDescription}
          itemName={staffToDelete?.full_name}
          onConfirm={handleDelete}
          onCancel={() => setStaffToDelete(null)}
          isDeleting={deleteStaffMutation.isPending}
          confirmLabel="Delete Staff Member"
        />
      </PageContainer>
    </RouteGuard>
  );
}
