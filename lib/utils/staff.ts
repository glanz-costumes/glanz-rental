/**
 * Staff utility functions
 * 
 * @module lib/utils/staff
 */

import { Shield, UserCog, User as UserIcon, type LucideIcon } from "lucide-react";
import type { User, UserRole } from "@/lib/types";

/**
 * Get badge color class for staff role
 * 
 * @param role - Staff role
 * @returns Tailwind CSS classes for badge color
 * 
 * @example
 * ```typescript
 * const color = getRoleBadgeColor("super_admin");
 * // Returns: "bg-gradient-to-r from-purple-500 to-purple-600 text-white border-0"
 * ```
 */
export function getRoleBadgeColor(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "bg-gradient-to-r from-purple-500 to-purple-600 text-white border-0";
    case "branch_admin":
      return "bg-gradient-to-r from-blue-500 to-blue-600 text-white border-0";
    default:
      return "bg-gradient-to-r from-gray-500 to-gray-600 text-white border-0";
  }
}

/**
 * Get human-readable label for staff role
 * 
 * @param role - Staff role
 * @returns Human-readable role label
 * 
 * @example
 * ```typescript
 * const label = getRoleLabel("super_admin");
 * // Returns: "Super Admin"
 * ```
 */
export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "branch_admin":
      return "Branch Admin";
    default:
      return "Staff";
  }
}

/**
 * Get icon component for staff role
 * 
 * @param role - Staff role
 * @returns Lucide icon component
 * 
 * @example
 * ```typescript
 * const Icon = getRoleIcon("super_admin");
 * // Returns: Shield component
 * ```
 */
export function getRoleIcon(role: UserRole): LucideIcon {
  switch (role) {
    case "super_admin":
      return Shield;
    case "branch_admin":
      return UserCog;
    default:
      return UserIcon;
  }
}

/**
 * Get gradient accent bar color class for staff role
 * 
 * @param role - Staff role
 * @returns Tailwind CSS classes for gradient accent bar
 */
export function getRoleAccentColor(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "bg-gradient-to-r from-purple-500 to-purple-600";
    case "branch_admin":
      return "bg-gradient-to-r from-blue-500 to-blue-600";
    default:
      return "bg-gradient-to-r from-gray-500 to-gray-600";
  }
}

/**
 * Get avatar background color class for staff role
 * 
 * @param role - Staff role
 * @returns Tailwind CSS classes for avatar background
 */
export function getRoleAvatarBg(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "bg-gradient-to-br from-purple-100 to-purple-200";
    case "branch_admin":
      return "bg-gradient-to-br from-blue-100 to-blue-200";
    default:
      return "bg-gradient-to-br from-[#273492]/10 to-[#273492]/20";
  }
}

/**
 * Get icon color class for staff role
 * 
 * @param role - Staff role
 * @returns Tailwind CSS classes for icon color
 */
export function getRoleIconColor(role: UserRole): string {
  switch (role) {
    case "super_admin":
      return "text-purple-600";
    case "branch_admin":
      return "text-blue-600";
    default:
      return "text-[#273492]";
  }
}

/**
 * Check if current user can edit a staff member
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
export function canEditStaff(currentUser: User | null | undefined, staffMember: User): boolean {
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
 * Check if current user can toggle active status of a staff member
 * 
 * @param currentUser - Current logged-in user
 * @param staffMember - Staff member to check permissions for
 * @returns True if current user can toggle active status
 */
export function canToggleActive(currentUser: User | null | undefined, staffMember: User): boolean {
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
 */
export function isEditingSelf(currentUser: User | null | undefined, staffMember: User): boolean {
  if (!currentUser) return false;
  return currentUser.id === staffMember.id;
}

/**
 * Check if current user can delete a staff member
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
export function canDeleteStaff(currentUser: User | null | undefined, staffMember: User): boolean {
  if (!currentUser) return false;
  
  // Only super admin can delete
  if (currentUser.role !== "super_admin") return false;
  
  // Cannot delete super admin accounts
  if (staffMember.role === "super_admin") return false;
  
  return true;
}

/**
 * Check if role can be changed
 * 
 * @param currentRole - Current role of the staff member
 * @returns True if role can be changed
 */
export function canChangeRole(currentRole: UserRole): boolean {
  // Super admin role is permanent
  return currentRole !== "super_admin";
}

