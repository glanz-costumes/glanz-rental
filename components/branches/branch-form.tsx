"use client";

/**
 * Reusable Branch Form Component
 * 
 * A comprehensive, accessible form component for creating and editing branches.
 * Features:
 * - Form validation using react-hook-form + zod
 * - Input sanitization
 * - Accessibility (ARIA labels, roles)
 * - Error handling
 * - Loading states
 * 
 * @module components/branches/branch-form
 */

import { memo, useState, useMemo } from "react";
import { Building2, Save, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { StandardButton, DeleteConfirmationDialog } from "@/components/shared";
import { useBranchForm } from "@/lib/hooks/use-branch-form";
import type { BranchFormProps } from "@/lib/types/branches";

/**
 * Branch Form Component
 * 
 * @param props - BranchFormProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <BranchForm
 *   mode="create"
 *   onSubmit={handleCreate}
 *   isLoading={isCreating}
 *   onCancel={() => router.back()}
 * />
 * ```
 */
export const BranchForm = memo(function BranchForm({
  initialData,
  onSubmit,
  onDelete,
  mode,
  isLoading = false,
  isDeleting = false,
  onCancel,
}: BranchFormProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
    resetForm,
  } = useBranchForm({
    initialData: initialData || null,
    onSubmit,
    onSuccess: () => {
      resetForm();
    },
  });

  const isFormLoading = isLoading || isSubmitting;
  const showDeleteButton = mode === "edit" && onDelete;

  /**
   * Delete dialog description memoized for performance
   */
  const deleteDialogDescription = useMemo(
    () => (
      <>
        Are you sure you want to delete "{initialData?.name}"? This action cannot be undone.
        <br /><br />
        <strong className="text-red-600">Warning:</strong> This will also delete all orders associated with this branch.
        Staff members assigned to this branch will have their branch assignment removed.
      </>
    ),
    [initialData?.name]
  );

  return (
    <Card className="p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-[#273492]/10 rounded-lg" aria-hidden="true">
          <Building2 className="h-6 w-6 text-[#273492]" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            {mode === "create" ? "Create New Branch" : "Edit Branch"}
          </h2>
          <p className="text-sm text-gray-600">
            {mode === "create" 
              ? "Add a new branch location" 
              : "Update branch information"}
          </p>
        </div>
      </div>

      <form 
        onSubmit={handleSubmit} 
        className="space-y-6"
        aria-label={mode === "create" ? "Create branch form" : "Edit branch form"}
        noValidate
      >
        {/* Branch Name Field */}
        <div className="space-y-2">
          <Label 
            htmlFor="branch-name" 
            className="text-sm font-semibold"
          >
            Branch Name <span className="text-[#e7342f]" aria-label="required">*</span>
          </Label>
          <Input
            id="branch-name"
            type="text"
            placeholder="e.g., Main Branch, Downtown Branch"
            className="h-12"
            aria-label="Branch name"
            aria-required="true"
            aria-invalid={errors.name ? "true" : "false"}
            aria-describedby={errors.name ? "name-error" : "name-help"}
            {...register("name")}
          />
          {errors.name && (
            <span 
              id="name-error" 
              role="alert" 
              className="text-red-500 text-sm block"
              aria-live="polite"
            >
              {errors.name.message}
            </span>
          )}
          {!errors.name && (
            <span 
              id="name-help" 
              className="text-gray-500 text-xs block sr-only"
            >
              Enter a unique name for this branch location
            </span>
          )}
        </div>

        {/* Address Field */}
        <div className="space-y-2">
          <Label 
            htmlFor="branch-address" 
            className="text-sm font-semibold"
          >
            Address <span className="text-[#e7342f]" aria-label="required">*</span>
          </Label>
          <Textarea
            id="branch-address"
            placeholder="Enter full address"
            className="w-full h-24"
            aria-label="Branch address"
            aria-required="true"
            aria-invalid={errors.address ? "true" : "false"}
            aria-describedby={errors.address ? "address-error" : "address-help"}
            {...register("address")}
          />
          {errors.address && (
            <span 
              id="address-error" 
              role="alert" 
              className="text-red-500 text-sm block"
              aria-live="polite"
            >
              {errors.address.message}
            </span>
          )}
          {!errors.address && (
            <span 
              id="address-help" 
              className="text-gray-500 text-xs block sr-only"
            >
              Enter the complete address of this branch location
            </span>
          )}
        </div>

        {/* Phone Field */}
        <div className="space-y-2">
          <Label 
            htmlFor="branch-phone" 
            className="text-sm font-semibold"
          >
            Phone Number
          </Label>
          <Input
            id="branch-phone"
            type="tel"
            placeholder="+91 98765 43210"
            className="h-12"
            aria-label="Branch phone number"
            aria-required="false"
            aria-invalid={errors.phone ? "true" : "false"}
            aria-describedby={errors.phone ? "phone-error" : "phone-help"}
            inputMode="tel"
            {...register("phone")}
          />
          {errors.phone && (
            <span 
              id="phone-error" 
              role="alert" 
              className="text-red-500 text-sm block"
              aria-live="polite"
            >
              {errors.phone.message}
            </span>
          )}
          {!errors.phone && (
            <span 
              id="phone-help" 
              className="text-gray-500 text-xs block sr-only"
            >
              Optional: Enter contact phone number for this branch
            </span>
          )}
        </div>

        {/* Action Buttons */}
        <div className={`flex items-center ${showDeleteButton ? "justify-between" : "justify-end"} pt-4 border-t`}>
          {showDeleteButton && (
            <StandardButton
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteDialog(true)}
              disabled={isFormLoading || isDeleting}
              icon={Trash2}
              aria-label="Delete branch"
            >
              Delete Branch
            </StandardButton>
          )}

          <div className="flex gap-3 ml-auto">
            {onCancel && (
              <StandardButton
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isFormLoading}
                aria-label="Cancel and go back"
              >
                Cancel
              </StandardButton>
            )}
            <StandardButton
              type="submit"
              disabled={isFormLoading || !isDirty}
              loading={isFormLoading}
              icon={Save}
              aria-label={mode === "create" ? "Create branch" : "Save changes"}
            >
              {mode === "create" ? "Create Branch" : "Save Changes"}
            </StandardButton>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      {showDeleteButton && onDelete && (
        <DeleteConfirmationDialog
          open={showDeleteDialog}
          onOpenChange={setShowDeleteDialog}
          title="Delete Branch"
          description={deleteDialogDescription}
          itemName={initialData?.name}
          onConfirm={onDelete}
          isDeleting={isDeleting}
          confirmLabel="Delete Branch"
        />
      )}
    </Card>
  );
});

