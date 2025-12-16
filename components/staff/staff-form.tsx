/**
 * Reusable Staff Form Component
 * 
 * A comprehensive, accessible form component for creating and editing staff members.
 * Features:
 * - Form validation using react-hook-form + zod
 * - Input sanitization
 * - Accessibility (ARIA labels, roles)
 * - Error handling
 * - Loading states
 * - Password visibility toggles (create mode only)
 * 
 * @module components/staff/staff-form
 */

import { memo, useState, useMemo, useEffect } from "react";
import { UserCog, Save, Trash2, Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectItem } from "@/components/ui/select";
import { StandardButton, DeleteConfirmationDialog } from "@/components/shared";
import { useStaffForm } from "@/lib/hooks/use-staff-form";
import { canChangeRole } from "@/lib/utils/staff";
import { getAvailableRolesForStaff } from "@/domain/staff";
import { logger } from "@/lib/utils/logger";
import type { StaffFormProps } from "@/lib/types/staff";
import type { UserRole } from "@/lib/types";

/**
 * Staff Form Component
 * 
 * @param props - StaffFormProps
 * @returns JSX.Element
 * 
 * @example
 * ```tsx
 * <StaffForm
 *   mode="create"
 *   onSubmit={handleCreate}
 *   isLoading={isCreating}
 *   onCancel={() => router.back()}
 *   availableBranches={branches}
 *   currentUser={user}
 * />
 * ```
 */
export const StaffForm = memo(function StaffForm({
  initialData,
  onSubmit,
  onDelete,
  mode,
  isLoading = false,
  isDeleting = false,
  onCancel,
  availableBranches = [],
  currentUser,
}: StaffFormProps) {
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [email, setEmail] = useState<string>("");

  const {
    register,
    handleSubmit: formHandleSubmit,
    formState: { errors, isSubmitting, isDirty },
    resetForm,
    watch,
    setValue,
  } = useStaffForm({
    mode,
    initialData: initialData || null,
    onSubmit,
    onSuccess: () => {
      resetForm();
    },
  });

  // Wrap handleSubmit with logging to debug form submission
  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); // Prevent default form submission

    // ✅ FIX: Ensure email is set before validation
    if (mode === "edit" && (!email || email === "Loading email...")) {
      const fallbackEmail = initialData?.username || "";
      if (fallbackEmail) {
        setEmail(fallbackEmail);
        setValue("email", fallbackEmail, { shouldValidate: true, shouldDirty: false });
        // Wait a moment for setValue to take effect, then submit
        setTimeout(() => {
          // Call formHandleSubmit without event - it's already a wrapped handler
          formHandleSubmit();
        }, 50);
        return;
      } else {
        console.error("❌ Email not set and no fallback available - form cannot submit");
        // Show error to user
        if (errors.email) {
          // Error already shown by react-hook-form
        } else {
          setValue("email", "", { shouldValidate: true });
        }
        return;
      }
    }

    // ✅ DETAILED ERROR LOGGING
    console.log("📝 Form onSubmit event triggered", {
      mode,
      errors: Object.keys(errors),
      errorCount: Object.keys(errors).length,
      email: email || initialData?.username || "NOT SET",
      hasEmailError: !!errors.email,
      // Show detailed error messages for each field
      errorDetails: Object.entries(errors).map(([field, error]) => ({
        field,
        message: (error as any)?.message || "Unknown error",
      })),
    });

    // Log current form values for debugging
    const formValues = {
      role: watch("role"),
      branch_id: watch("branch_id"),
      full_name: watch("full_name"),
      phone: watch("phone"),
    };
    console.log("📋 Current form values:", formValues);

    // ✅ FIX: Call formHandleSubmit without event - react-hook-form's handleSubmit returns a function
    formHandleSubmit();
  };

  // Fetch email for edit mode and set it in the form
  useEffect(() => {
    if (mode === "edit" && initialData?.id) {
      // ✅ FIX: Set email immediately from username as fallback (username is often the email)
      // This ensures email is always available for form validation
      const fallbackEmail = initialData?.username || "";
      if (fallbackEmail && !email) {
        setEmail(fallbackEmail);
        setValue("email", fallbackEmail, { shouldValidate: true, shouldDirty: false });
      }

      // Then try to fetch actual email from API (this will override fallback if successful)
      const fetchEmail = async () => {
        try {
          const response = await fetch(`/api/staff/${initialData.id}/email`);
          if (response.ok) {
            const { data } = await response.json();
            const fetchedEmail = data.email || "";
            if (fetchedEmail) {
              setEmail(fetchedEmail);
              // Update form value with actual email from API
              setValue("email", fetchedEmail, { shouldValidate: true, shouldDirty: false });
            }
          } else {
            // API call failed - fallback already set above, just log warning
            if (!fallbackEmail) {
              logger.error("Email API failed and no fallback available", { context: "StaffForm", operation: "fetchEmail", staffId: initialData.id, responseStatus: response.status });
            }
          }
        } catch (error: unknown) {
          // Network error - fallback already set above, just log error if no fallback
          if (!fallbackEmail) {
            logger.error("Error fetching email", error, { context: "StaffForm", operation: "fetchEmail", staffId: initialData.id });
          }
        }
      };

      // Only fetch if we don't already have email set
      if (!email) {
        fetchEmail();
      }
    }
  }, [mode, initialData?.id, initialData?.username, setValue]); // Removed email from deps to prevent infinite loop

  const isFormLoading = isLoading || isSubmitting;
  const showDeleteButton = mode === "edit" && onDelete && initialData?.role !== "super_admin";
  const selectedRole = watch("role");
  const isSuperAdmin = initialData?.role === "super_admin";
  const canSelectRole = currentUser?.role === "super_admin";
  const canSelectBranch = currentUser?.role === "super_admin" || currentUser?.role === "branch_admin";

  // Filter available roles based on current user and mode
  // Uses domain layer for business logic
  const availableRoles = useMemo(() => {
    return getAvailableRolesForStaff(currentUser, mode);
  }, [currentUser, mode]);

  // Check if editing super admin (limited fields)
  const isEditingSuperAdmin = mode === "edit" && isSuperAdmin;
  const isEditingOwnSuperAdmin = isEditingSuperAdmin && currentUser?.id === initialData?.id;

  /**
   * Delete dialog description memoized for performance
   */
  const deleteDialogDescription = useMemo(
    () => (
      <>
        Are you sure you want to delete "{initialData?.full_name}"? This action cannot be undone.
        <br /><br />
        <strong className="text-red-600">Warning:</strong> This will permanently delete the staff member's account.
        If they have existing orders, deletion will be prevented to maintain data integrity.
      </>
    ),
    [initialData?.full_name]
  );

  return (
    <Card className="p-6 md:p-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 bg-[#273492]/10 rounded-lg" aria-hidden="true">
          <UserCog className="h-6 w-6 text-[#273492]" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            {mode === "create" ? "Create New Staff" : "Edit Staff Member"}
          </h2>
          <p className="text-sm text-gray-600">
            {mode === "create"
              ? "Add a new staff member to the system"
              : isEditingOwnSuperAdmin
                ? "You can only edit your name and phone number"
                : "Update staff member information"}
          </p>
        </div>
      </div>

      {/* Super Admin Self-Edit Notice */}
      {isEditingOwnSuperAdmin && (
        <div className="mb-6 p-4 bg-purple-50 border border-purple-200 rounded-lg">
          <p className="text-sm text-purple-700">
            <strong>Note:</strong> As a Super Admin, you can only edit your name and phone number.
            Your email and role cannot be changed.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
        aria-label={mode === "create" ? "Create staff form" : "Edit staff form"}
        noValidate
      >
        {/* Email Field */}
        {mode === "create" ? (
          <div className="space-y-2">
            <Label
              htmlFor="staff-email"
              className="text-sm font-semibold"
            >
              Email <span className="text-[#e7342f]" aria-label="required">*</span>
            </Label>
            <Input
              id="staff-email"
              type="email"
              placeholder="staff@example.com"
              className="h-12"
              aria-label="Email address"
              aria-required="true"
              aria-invalid={errors.email ? "true" : "false"}
              aria-describedby={errors.email ? "email-error" : "email-help"}
              {...register("email")}
            />
            {errors.email && (
              <span
                id="email-error"
                role="alert"
                className="text-red-500 text-sm block"
                aria-live="polite"
              >
                {errors.email.message}
              </span>
            )}
            {!errors.email && (
              <span
                id="email-help"
                className="text-gray-500 text-xs block sr-only"
              >
                Enter a valid email address for the staff member
              </span>
            )}
          </div>
        ) : (
          <>
            {/* Hidden email field for form validation (email is required but read-only in UI) */}
            {/* Note: Email value is set via setValue in useEffect, this hidden input ensures it's registered */}
            <input
              type="hidden"
              {...register("email")}
            />
            <div className="space-y-2">
              <Label
                htmlFor="staff-email"
                className="text-sm font-semibold"
              >
                Email
              </Label>
              <Input
                id="staff-email"
                type="email"
                value={email || initialData?.username || "Loading email..."}
                placeholder="Loading email..."
                className="h-12 bg-gray-50"
                disabled
                readOnly
                aria-label="Email address (read-only)"
                aria-describedby="email-readonly-help"
              />
              <p
                id="email-readonly-help"
                className="text-xs text-gray-500 mt-1"
              >
                Email cannot be changed
              </p>
              {errors.email && (
                <span
                  id="email-error"
                  role="alert"
                  className="text-red-500 text-sm block mt-1"
                  aria-live="polite"
                >
                  {errors.email.message}
                </span>
              )}
              {!email && !initialData?.username && (
                <p className="text-xs text-amber-600 mt-1">
                  ⚠️ Email is loading. If it doesn't appear, please refresh the page.
                </p>
              )}
            </div>
          </>
        )}

        {/* Password Fields - Only for create mode */}
        {mode === "create" && (
          <>
            <div className="space-y-2">
              <Label
                htmlFor="staff-password"
                className="text-sm font-semibold"
              >
                Password <span className="text-[#e7342f]" aria-label="required">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Minimum 8 characters"
                  className="h-12 pr-12"
                  aria-label="Password"
                  aria-required="true"
                  aria-invalid={mode === "create" && "password" in errors && errors.password ? "true" : "false"}
                  aria-describedby={mode === "create" && "password" in errors && errors.password ? "password-error" : "password-help"}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-500" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-500" />
                  )}
                </button>
              </div>
              {mode === "create" && "password" in errors && errors.password && (
                <span
                  id="password-error"
                  role="alert"
                  className="text-red-500 text-sm block"
                  aria-live="polite"
                >
                  {errors.password.message}
                </span>
              )}
              {mode === "create" && (!("password" in errors) || !errors.password) && (
                <span
                  id="password-help"
                  className="text-gray-500 text-xs block sr-only"
                >
                  Enter a password with at least 8 characters
                </span>
              )}
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="staff-confirm-password"
                className="text-sm font-semibold"
              >
                Confirm Password <span className="text-[#e7342f]" aria-label="required">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="staff-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  className="h-12 pr-12"
                  aria-label="Confirm password"
                  aria-required="true"
                  aria-invalid={mode === "create" && "confirmPassword" in errors && errors.confirmPassword ? "true" : "false"}
                  aria-describedby={mode === "create" && "confirmPassword" in errors && errors.confirmPassword ? "confirm-password-error" : "confirm-password-help"}
                  {...register("confirmPassword")}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2"
                  aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-5 w-5 text-gray-500" />
                  ) : (
                    <Eye className="h-5 w-5 text-gray-500" />
                  )}
                </button>
              </div>
              {mode === "create" && "confirmPassword" in errors && errors.confirmPassword && (
                <span
                  id="confirm-password-error"
                  role="alert"
                  className="text-red-500 text-sm block"
                  aria-live="polite"
                >
                  {errors.confirmPassword.message}
                </span>
              )}
              {mode === "create" && (!("confirmPassword" in errors) || !errors.confirmPassword) && (
                <span
                  id="confirm-password-help"
                  className="text-gray-500 text-xs block sr-only"
                >
                  Re-enter the password to confirm
                </span>
              )}
            </div>
          </>
        )}

        {/* Full Name Field */}
        <div className="space-y-2">
          <Label
            htmlFor="staff-full-name"
            className="text-sm font-semibold"
          >
            Full Name <span className="text-[#e7342f]" aria-label="required">*</span>
          </Label>
          <Input
            id="staff-full-name"
            type="text"
            placeholder="Enter full name"
            className="h-12"
            aria-label="Full name"
            aria-required="true"
            aria-invalid={errors.full_name ? "true" : "false"}
            aria-describedby={errors.full_name ? "full-name-error" : "full-name-help"}
            {...register("full_name")}
          />
          {errors.full_name && (
            <span
              id="full-name-error"
              role="alert"
              className="text-red-500 text-sm block"
              aria-live="polite"
            >
              {errors.full_name.message}
            </span>
          )}
          {!errors.full_name && (
            <span
              id="full-name-help"
              className="text-gray-500 text-xs block sr-only"
            >
              Enter the staff member's full name
            </span>
          )}
        </div>

        {/* Phone Field */}
        <div className="space-y-2">
          <Label
            htmlFor="staff-phone"
            className="text-sm font-semibold"
          >
            Phone Number
          </Label>
          <Input
            id="staff-phone"
            type="tel"
            placeholder="Enter phone number"
            className="h-12"
            maxLength={10}
            aria-label="Phone number"
            aria-required="false"
            aria-invalid={errors.phone ? "true" : "false"}
            aria-describedby={errors.phone ? "phone-error" : "phone-help"}
            inputMode="tel"
            {...register("phone", {
              onChange: (e) => {
                // Auto-format: remove non-digits and limit to 10
                const value = e.target.value.replace(/\D/g, "").slice(0, 10);
                e.target.value = value;
              },
            })}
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
              Optional: Enter contact phone number
            </span>
          )}
        </div>

        {/* Role Field - Hidden when editing super admin (self-edit) */}
        {!isEditingOwnSuperAdmin && (
          <div className="space-y-2">
            <Label
              htmlFor="staff-role"
              className="text-sm font-semibold"
            >
              Role <span className="text-[#e7342f]" aria-label="required">*</span>
            </Label>
            <Select
              id="staff-role"
              {...register("role", {
                onChange: (e) => {
                  const newRole = e.target.value as UserRole;
                  // Reset branch_id if switching to super_admin
                  if (newRole === "super_admin") {
                    setValue("branch_id", "");
                  }
                },
              })}
              disabled={!canSelectRole || isSuperAdmin}
              aria-label="Staff role"
              aria-required="true"
              aria-invalid={errors.role ? "true" : "false"}
              aria-describedby={errors.role ? "role-error" : "role-help"}
            >
              {availableRoles.map((role) => (
                <SelectItem key={role} value={role}>
                  {role === "super_admin" ? "Super Admin" : role === "branch_admin" ? "Branch Admin" : "Staff"}
                </SelectItem>
              ))}
            </Select>
            {errors.role && (
              <span
                id="role-error"
                role="alert"
                className="text-red-500 text-sm block"
                aria-live="polite"
              >
                {errors.role.message}
              </span>
            )}
            {isSuperAdmin && (
              <p className="text-xs text-purple-600 mt-1 font-medium">
                ⚠️ Super Admin role is permanent and cannot be changed
              </p>
            )}
            {!errors.role && !isSuperAdmin && (
              <span
                id="role-help"
                className="text-gray-500 text-xs block sr-only"
              >
                Select the role for this staff member
              </span>
            )}
          </div>
        )}

        {/* Role Display (Read-only) - When editing own super admin */}
        {isEditingOwnSuperAdmin && (
          <div className="space-y-2">
            <Label
              htmlFor="staff-role-display"
              className="text-sm font-semibold"
            >
              Role
            </Label>
            <Input
              id="staff-role-display"
              type="text"
              value="Super Admin"
              className="h-12 bg-gray-50"
              disabled
              readOnly
              aria-label="Role (read-only)"
            />
            <p className="text-xs text-purple-600 mt-1 font-medium">
              ⚠️ Super Admin role is permanent and cannot be changed
            </p>
          </div>
        )}

        {/* Branch Field - Only for non-super_admin roles */}
        {selectedRole !== "super_admin" && !isEditingOwnSuperAdmin && (
          <div className="space-y-2">
            <Label
              htmlFor="staff-branch"
              className="text-sm font-semibold"
            >
              Branch <span className="text-[#e7342f]" aria-label="required">*</span>
            </Label>
            <Select
              id="staff-branch"
              {...register("branch_id")}
              disabled={!canSelectBranch || (currentUser?.role === "branch_admin")}
              required
              aria-label="Branch assignment"
              aria-required="true"
              aria-invalid={errors.branch_id ? "true" : "false"}
              aria-describedby={errors.branch_id ? "branch-error" : "branch-help"}
            >
              <SelectItem value="">Select a branch</SelectItem>
              {availableBranches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </Select>
            {errors.branch_id && (
              <span
                id="branch-error"
                role="alert"
                className="text-red-500 text-sm block"
                aria-live="polite"
              >
                {errors.branch_id.message}
              </span>
            )}
            {currentUser?.role === "branch_admin" && (
              <p className="text-xs text-gray-500 mt-1">
                Branch admins can only create staff for their own branch.
              </p>
            )}
            {availableBranches.length === 0 && (
              <p className="text-xs text-red-500 mt-1">
                No branches available. Please create a branch first.
              </p>
            )}
            {!errors.branch_id && availableBranches.length > 0 && (
              <span
                id="branch-help"
                className="text-gray-500 text-xs block sr-only"
              >
                Select the branch for this staff member
              </span>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className={`flex items-center ${showDeleteButton ? "justify-between" : "justify-end"} pt-4 border-t`}>
          {showDeleteButton && (
            <StandardButton
              type="button"
              variant="destructive"
              onClick={() => setShowDeleteDialog(true)}
              disabled={isFormLoading || isDeleting}
              icon={Trash2}
              aria-label="Delete staff member"
            >
              Delete Staff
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
              disabled={isFormLoading}
              loading={isFormLoading}
              icon={Save}
              aria-label={mode === "create" ? "Create staff member" : "Save changes"}
            >
              {mode === "create" ? "Create Staff" : "Save Changes"}
            </StandardButton>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      {showDeleteButton && onDelete && (
        <DeleteConfirmationDialog
          open={showDeleteDialog}
          onOpenChange={setShowDeleteDialog}
          title="Delete Staff Member"
          description={deleteDialogDescription}
          itemName={initialData?.full_name}
          onConfirm={onDelete}
          isDeleting={isDeleting}
          confirmLabel="Delete Staff Member"
        />
      )}
    </Card>
  );
});

