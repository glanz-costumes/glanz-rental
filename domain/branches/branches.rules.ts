/**
 * Branch Business Rules
 * 
 * Pure business logic functions for branch management.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/branches/branches.rules
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";

/**
 * Validate if a branch can be deleted
 * 
 * Business Rules:
 * - Main branch cannot be deleted
 * - Branches with existing orders cannot be deleted
 * 
 * @param supabase - Supabase client
 * @param branchId - Branch ID to validate
 * @param mainBranchId - ID of the main branch
 * @throws AppError if branch cannot be deleted
 * 
 * @example
 * ```typescript
 * await validateBranchDeletion(supabase, branchId, mainBranchId);
 * ```
 */
export async function validateBranchDeletion(
  supabase: SupabaseClient,
  branchId: string,
  mainBranchId: string | null
): Promise<void> {
  // Check if trying to delete main branch
  if (mainBranchId === branchId) {
    throw new AppError(
      "Cannot delete the main branch. This is the default branch and cannot be removed.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  // Check for existing orders
  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id")
    .eq("branch_id", branchId)
    .limit(1);

  if (ordersError) {
    throw new AppError(
      "Failed to check for existing orders",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (orders && orders.length > 0) {
    throw new AppError(
      "Cannot delete branch with existing orders. Please delete or reassign orders first.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }
}

/**
 * Check if a branch can be deleted
 * 
 * Business Rule: Main branch cannot be deleted
 * 
 * @param branchId - Branch ID to check
 * @param mainBranchId - ID of the main branch
 * @returns True if branch can be deleted
 * 
 * @example
 * ```typescript
 * if (!canDeleteBranch(branchId, mainBranchId)) {
 *   showToast("Cannot delete main branch", "error");
 * }
 * ```
 */
export function canDeleteBranch(
  branchId: string,
  mainBranchId: string | null
): boolean {
  return mainBranchId !== branchId;
}

/**
 * Get error message for branch deletion attempt
 * 
 * @param branchId - Branch ID being deleted
 * @param mainBranchId - ID of the main branch
 * @param branchName - Name of the branch (optional, for better error messages)
 * @returns Error message or null if deletion is allowed
 */
export function getBranchDeletionErrorMessage(
  branchId: string,
  mainBranchId: string | null,
  branchName?: string
): string | null {
  if (!canDeleteBranch(branchId, mainBranchId)) {
    const name = branchName ? `"${branchName}"` : "This branch";
    return `${name} is the main/default branch and cannot be removed.`;
  }
  return null;
}

/**
 * Check if a branch has existing orders
 * 
 * @param supabase - Supabase client
 * @param branchId - Branch ID to check
 * @returns True if branch has orders
 * 
 * @example
 * ```typescript
 * const hasOrders = await branchHasOrders(supabase, branchId);
 * ```
 */
export async function branchHasOrders(
  supabase: SupabaseClient,
  branchId: string
): Promise<boolean> {
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id")
    .eq("branch_id", branchId)
    .limit(1);

  if (error) {
    throw new AppError(
      "Failed to check for existing orders",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  return orders !== null && orders.length > 0;
}

