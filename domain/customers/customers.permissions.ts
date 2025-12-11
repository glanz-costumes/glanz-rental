/**
 * Customer Permissions Domain
 * 
 * Pure permission/authorization logic for customer management.
 * These functions determine what actions users can perform.
 * 
 * @module domain/customers/customers.permissions
 */

import type { User, Customer } from "@/lib/types";

/**
 * Check if current user can view a customer
 * 
 * Business Rules:
 * - All authenticated users can view all customers (shared across branches)
 * - This matches the RLS policy: "All authenticated users can view all customers"
 * 
 * @param currentUser - Current logged-in user
 * @returns True if user can view customers
 * 
 * @example
 * ```typescript
 * const canView = canViewCustomer(currentUser);
 * ```
 */
export function canViewCustomer(
  currentUser: User | null | undefined
): boolean {
  // All authenticated users can view all customers (per RLS policy)
  return currentUser !== null && currentUser !== undefined;
}

/**
 * Check if current user can edit a customer
 * 
 * Business Rules:
 * - All authenticated users can edit all customers
 * - This matches the RLS policy: "All authenticated users can update customers"
 * 
 * @param currentUser - Current logged-in user
 * @param customer - Customer to check permissions for
 * @returns True if user can edit customer
 * 
 * @example
 * ```typescript
 * const canEdit = canEditCustomer(currentUser, customer);
 * ```
 */
export function canEditCustomer(
  currentUser: User | null | undefined,
  customer: Customer
): boolean {
  // All authenticated users can edit all customers (per RLS policy)
  return currentUser !== null && currentUser !== undefined;
}

/**
 * Check if current user has permission to delete a customer
 * 
 * Business Rules:
 * - All authenticated users have permission to delete customers
 * - Note: Actual order validation (business rule) is in customers.rules.ts (validateCustomerDeletion)
 * - This is just the permission check (user must be authenticated)
 * 
 * @param currentUser - Current logged-in user
 * @param customer - Customer to check permissions for
 * @returns True if user has permission to delete customer (permission check only)
 * 
 * @example
 * ```typescript
 * const hasPermission = canDeleteCustomerPermission(currentUser, customer);
 * // Note: Still need to check validateCustomerDeletion() for order validation
 * ```
 */
export function canDeleteCustomerPermission(
  currentUser: User | null | undefined,
  customer: Customer
): boolean {
  // All authenticated users have permission to delete customers (per RLS policy)
  // Actual order validation (business rule) is done in validateCustomerDeletion() in customers.rules.ts
  return currentUser !== null && currentUser !== undefined;
}

/**
 * Check if current user can toggle customer active status
 * 
 * Business Rules:
 * - All authenticated users can toggle active status
 * - This matches the RLS policy: "All authenticated users can update customers"
 * 
 * @param currentUser - Current logged-in user
 * @param customer - Customer to check permissions for
 * @returns True if user can toggle active status
 * 
 * @example
 * ```typescript
 * const canToggle = canToggleCustomerActive(currentUser, customer);
 * ```
 */
export function canToggleCustomerActive(
  currentUser: User | null | undefined,
  customer: Customer
): boolean {
  // All authenticated users can toggle active status (per RLS policy)
  return currentUser !== null && currentUser !== undefined;
}

