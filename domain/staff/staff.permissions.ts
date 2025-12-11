/**
 * Staff Permissions Domain
 * 
 * Pure permission/authorization logic for staff management.
 * These functions determine what actions users can perform.
 * 
 * @module domain/staff/staff.permissions
 */

import type { User } from "@/lib/types";

/**
 * Check if current user can edit a staff member
 * 
 * Business Rules:
 * - Super admin can edit their own profile (name, phone only)
 * - Super admin can edit all non-super-admin staff with full access
 * - Branch admin can only edit staff from their branch
 * 
 * @param currentUser - Current logged-in user
 * @param staffMember - Staff member to check permissions for
 * @returns True if current user can edit the staff member
 * 
 * @example
 * ```typescript
 * const canEdit = canEditStaff(currentUser, staffMember);
 * ```
 */
export function canEditStaff(
  currentUser: User | null | undefined,
  staffMember: User
): boolean {
  if (!currentUser) return false;

  // Super admin can only edit their own profile (name, phone only)
  // OR can edit other staff (non-super-admin) with full access
  if (currentUser.role === "super_admin") {
    if (staffMember.role === "super_admin") {
      // Super admin can only edit themselves
      return currentUser.id === staffMember.id;
    }
    // Super admin can edit all non-super-admin staff
    return true;
  }

  // Branch admin can only edit staff from their branch
  if (currentUser.role === "branch_admin") {
    return staffMember.branch_id === currentUser.branch_id;
  }

  return false;
}

/**
 * Check if current user can delete a staff member
 * 
 * Business Rules:
 * - Only super admin can delete staff
 * - Super admin accounts cannot be deleted
 * 
 * @param currentUser - Current logged-in user
 * @param staffMember - Staff member to check permissions for
 * @returns True if current user can delete the staff member
 * 
 * @example
 * ```typescript
 * const canDelete = canDeleteStaff(currentUser, staffMember);
 * ```
 */
export function canDeleteStaff(
  currentUser: User | null | undefined,
  staffMember: User
): boolean {
  if (!currentUser) return false;

  // Only super admin can delete
  if (currentUser.role !== "super_admin") return false;

  // Cannot delete super admin accounts
  if (staffMember.role === "super_admin") return false;

  return true;
}

/**
 * Check if current user can toggle active status of a staff member
 * 
 * Business Rules:
 * - Only super admin can toggle active status
 * - Super admin accounts cannot be deactivated
 * 
 * @param currentUser - Current logged-in user
 * @param staffMember - Staff member to check permissions for
 * @returns True if current user can toggle active status
 * 
 * @example
 * ```typescript
 * const canToggle = canToggleActive(currentUser, staffMember);
 * ```
 */
export function canToggleActive(
  currentUser: User | null | undefined,
  staffMember: User
): boolean {
  if (!currentUser) return false;

  // Only super admin can toggle active status
  if (currentUser.role !== "super_admin") return false;

  // Cannot toggle super admin status
  if (staffMember.role === "super_admin") return false;

  return true;
}

/**
 * Check if staff member is editing their own profile
 * 
 * @param currentUser - Current logged-in user
 * @param staffMember - Staff member being edited
 * @returns True if editing own profile
 * 
 * @example
 * ```typescript
 * const isSelf = isEditingSelf(currentUser, staffMember);
 * ```
 */
export function isEditingSelf(
  currentUser: User | null | undefined,
  staffMember: User
): boolean {
  if (!currentUser) return false;
  return currentUser.id === staffMember.id;
}

/**
 * Check if current user can view staff from a specific branch
 * 
 * Business Rules:
 * - Super admin can view all staff
 * - Branch admin can only view staff from their branch
 * 
 * @param currentUser - Current logged-in user
 * @param staffBranchId - Branch ID of staff member
 * @returns True if current user can view the staff member
 */
export function canViewStaff(
  currentUser: User | null | undefined,
  staffBranchId: string | null | undefined
): boolean {
  if (!currentUser) return false;

  // Super admin can view all staff
  if (currentUser.role === "super_admin") return true;

  // Branch admin can only view staff from their branch
  if (currentUser.role === "branch_admin") {
    return staffBranchId === currentUser.branch_id;
  }

  return false;
}

