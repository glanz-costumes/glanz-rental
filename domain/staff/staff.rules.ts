/**
 * Staff Business Rules
 * 
 * Pure business logic functions for staff management.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/staff/staff.rules
 */

import type { User, UserRole } from "@/lib/types";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Get available roles for staff creation/edit based on current user
 * 
 * Business Rules:
 * - Super admin can create: staff, branch_admin (NOT super_admin)
 * - Branch admin can create: staff only
 * - In edit mode, super admin can see all roles but cannot change super_admin role
 * 
 * @param currentUser - Current logged-in user
 * @param mode - Form mode (create or edit)
 * @returns Array of available roles
 * 
 * @example
 * ```typescript
 * const roles = getAvailableRolesForStaff(currentUser, "create");
 * // Returns: ["staff", "branch_admin"] for super_admin
 * ```
 */
export function getAvailableRolesForStaff(
  currentUser: User | null | undefined,
  mode: "create" | "edit"
): UserRole[] {
  if (!currentUser) return [];

  if (mode === "create") {
    // In create mode, super_admin role cannot be created
    if (currentUser.role === "super_admin") {
      return ["staff", "branch_admin"];
    }
    if (currentUser.role === "branch_admin") {
      return ["staff"];
    }
    return [];
  } else {
    // In edit mode, show all roles (but super_admin role cannot be changed)
    if (currentUser.role === "super_admin") {
      return ["staff", "branch_admin", "super_admin"];
    }
    if (currentUser.role === "branch_admin") {
      return ["staff"];
    }
    return [];
  }
}

/**
 * Validate if a role can be created
 * 
 * Business Rules:
 * - Super admin role cannot be created (only one exists)
 * - Only staff or branch_admin roles can be created
 * 
 * @param role - Role to validate
 * @throws AppError if role cannot be created
 * 
 * @example
 * ```typescript
 * validateRoleCreation("super_admin"); // Throws error
 * validateRoleCreation("staff"); // OK
 * ```
 */
export function validateRoleCreation(role: UserRole): void {
  if (role === "super_admin") {
    throw new AppError(
      "Super admin role cannot be created. Only one super admin is allowed in the system.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  if (role !== "staff" && role !== "branch_admin") {
    throw new AppError(
      "Invalid role. Only 'staff' or 'branch_admin' roles can be created.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }
}

/**
 * Validate super admin uniqueness before creation
 * 
 * Business Rule: Only one super admin can exist in the system
 * 
 * @param supabaseAdmin - Supabase admin client
 * @param role - Role being created
 * @param requestId - Request ID for logging
 * @throws AppError if super admin already exists
 * 
 * @example
 * ```typescript
 * await validateSuperAdminUniqueness(supabaseAdmin, "super_admin", requestId);
 * ```
 */
export async function validateSuperAdminUniqueness(
  supabaseAdmin: SupabaseClient,
  role: UserRole,
  requestId?: string
): Promise<void> {
  // Only check if trying to create super_admin
  if (role !== "super_admin") {
    return;
  }

  // Check if super admin already exists
  const { data: existingSuperAdmin, error: checkError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("role", "super_admin")
    .limit(1)
    .maybeSingle();

  if (checkError) {
    throw new AppError(
      "Failed to validate super admin status",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (existingSuperAdmin) {
    throw new AppError(
      "Super admin already exists. Only one super admin is allowed in the system.",
      ERROR_CODES.DUPLICATE_SUPER_ADMIN,
      409
    );
  }
}

/**
 * Check if a staff member can be deleted
 * 
 * Business Rule: Super admin accounts cannot be deleted
 * 
 * @param staffMember - Staff member to check
 * @returns True if staff member can be deleted
 * 
 * @example
 * ```typescript
 * if (!canDeleteStaffMember(staffMember)) {
 *   showToast("Super admin accounts cannot be deleted", "error");
 * }
 * ```
 */
export function canDeleteStaffMember(staffMember: User): boolean {
  return staffMember.role !== "super_admin";
}

/**
 * Check if a staff member can be deactivated
 * 
 * Business Rule: Super admin accounts cannot be deactivated
 * 
 * @param staffMember - Staff member to check
 * @returns True if staff member can be deactivated
 * 
 * @example
 * ```typescript
 * if (!canDeactivateStaffMember(staffMember)) {
 *   showToast("Super admin accounts cannot be deactivated", "error");
 * }
 * ```
 */
export function canDeactivateStaffMember(staffMember: User): boolean {
  return staffMember.role !== "super_admin";
}

/**
 * Get error message for staff deletion attempt
 * 
 * @param staffMember - Staff member being deleted
 * @returns Error message or null if deletion is allowed
 */
export function getStaffDeletionErrorMessage(staffMember: User): string | null {
  if (!canDeleteStaffMember(staffMember)) {
    return "Super admin accounts cannot be deleted";
  }
  return null;
}

/**
 * Get error message for staff deactivation attempt
 * 
 * @param staffMember - Staff member being deactivated
 * @returns Error message or null if deactivation is allowed
 */
export function getStaffDeactivationErrorMessage(staffMember: User): string | null {
  if (!canDeactivateStaffMember(staffMember)) {
    return "Super admin accounts cannot be deactivated";
  }
  return null;
}

