/**
 * Customer Business Rules
 * 
 * Pure business logic functions for customer management.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/customers/customers.rules
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError, ERROR_CODES } from "@/lib/utils/error-handler";
import type { Customer, Order, OrderStatus } from "@/lib/types";

/**
 * Validate if a customer can be deleted
 * 
 * Business Rules:
 * - Customer can only be deleted if ALL orders are "completed" or "cancelled"
 * - Cannot delete if customer has "active", "pending_return", "scheduled", "partially_returned", or "flagged" orders
 * 
 * @param supabase - Supabase client
 * @param customerId - Customer ID to validate
 * @throws AppError if customer cannot be deleted
 * 
 * @example
 * ```typescript
 * await validateCustomerDeletion(supabase, customerId);
 * ```
 */
export async function validateCustomerDeletion(
  supabase: SupabaseClient,
  customerId: string
): Promise<void> {
  // Check for existing orders
  const { data: orders, error: ordersError } = await supabase
    .from("orders")
    .select("id, status")
    .eq("customer_id", customerId)
    .limit(1000); // Get all orders (reasonable limit)

  if (ordersError) {
    throw new AppError(
      "Failed to check for existing orders",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (!orders || orders.length === 0) {
    // No orders, can delete
    return;
  }

  // Check if all orders are in allowed statuses (completed or cancelled)
  const allowedStatuses: OrderStatus[] = ["completed", "cancelled"];
  const hasActiveOrders = orders.some(
    (order) => !allowedStatuses.includes(order.status as OrderStatus)
  );

  if (hasActiveOrders) {
    throw new AppError(
      "Cannot delete customer with active orders. All orders must be completed or cancelled first.",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }
}

/**
 * Check if a customer can be deleted
 * 
 * Business Rule: Customer can only be deleted if all orders are "completed" or "cancelled"
 * 
 * @param supabase - Supabase client
 * @param customerId - Customer ID to check
 * @returns True if customer can be deleted (all orders completed/cancelled)
 * 
 * @example
 * ```typescript
 * const canDelete = await canDeleteCustomer(supabase, customerId);
 * if (!canDelete) {
 *   showToast("Cannot delete customer with active orders", "error");
 * }
 * ```
 */
export async function canDeleteCustomer(
  supabase: SupabaseClient,
  customerId: string
): Promise<boolean> {
  try {
    await validateCustomerDeletion(supabase, customerId);
    return true;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 400) {
      return false;
    }
    // Re-throw server errors
    throw error;
  }
}

/**
 * Get error message for customer deletion attempt
 * 
 * @param supabase - Supabase client
 * @param customerId - Customer ID being deleted
 * @param customerName - Optional customer name for better error message
 * @returns Error message or null if deletion is allowed
 * 
 * @example
 * ```typescript
 * const errorMessage = await getCustomerDeletionErrorMessage(supabase, customerId, customer.name);
 * if (errorMessage) {
 *   showToast(errorMessage, "error");
 * }
 * ```
 */
export async function getCustomerDeletionErrorMessage(
  supabase: SupabaseClient,
  customerId: string,
  customerName?: string
): Promise<string | null> {
  try {
    await validateCustomerDeletion(supabase, customerId);
    return null;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 400) {
      const name = customerName ? `"${customerName}"` : "This customer";
      return `${name} has active orders. All orders must be completed or cancelled before deletion.`;
    }
    // Re-throw server errors
    throw error;
  }
}

/**
 * Calculate customer dues from orders
 * 
 * Business Rule: Sum total_amount from orders with status "active" or "pending_return"
 * 
 * @param orders - Raw order data from Supabase query
 * @returns Map of customerId -> due amount
 * 
 * @example
 * ```typescript
 * const duesMap = calculateCustomerDues(pendingOrders);
 * const customerDue = duesMap.get(customerId) || 0;
 * ```
 */
export function calculateCustomerDues(
  orders: Array<{ customer_id: string; total_amount: number; status: string }>
): Map<string, number> {
  const duesMap = new Map<string, number>();

  if (!orders || orders.length === 0) {
    return duesMap;
  }

  // Filter orders with status "active" or "pending_return"
  const activeStatuses = ["active", "pending_return"];
  const activeOrders = orders.filter((order) =>
    activeStatuses.includes(order.status)
  );

  // Calculate dues - optimized single pass with Map for O(1) lookups
  for (let i = 0; i < activeOrders.length; i++) {
    const order = activeOrders[i];
    const customerId = order.customer_id;
    const amount = order.total_amount || 0;
    duesMap.set(customerId, (duesMap.get(customerId) || 0) + amount);
  }

  return duesMap;
}

/**
 * Calculate customer statistics from orders
 * 
 * Business Rules:
 * - totalOrders: Count of all orders
 * - totalSpent: Sum of all order total_amount
 * - activeOrders: Count of orders with status "active" or "pending_return"
 * - activeDeposits: Sum of security deposits that are collected but not refunded
 * 
 * @param orders - Array of customer orders
 * @returns Customer statistics object
 * 
 * @example
 * ```typescript
 * const stats = calculateCustomerStats(orders);
 * // Returns: {
 * //   totalOrders: 10,
 * //   totalSpent: 50000,
 * //   activeOrders: 2,
 * //   activeDeposits: 5000
 * // }
 * ```
 */
export function calculateCustomerStats(orders: Order[] | undefined): {
  totalOrders: number;
  totalSpent: number;
  activeOrders: number;
  activeDeposits: number;
} {
  if (!orders || orders.length === 0) {
    return {
      totalOrders: 0,
      totalSpent: 0,
      activeOrders: 0,
      activeDeposits: 0,
    };
  }

  const totalOrders = orders.length;
  const totalSpent = orders.reduce((sum, order) => sum + (order.total_amount || 0), 0);

  // Active orders are those with status "active" or "pending_return"
  const activeOrders = orders.filter(
    (order) => order.status === "active" || order.status === "pending_return"
  ).length;

  // Active deposits are security deposits that are collected but not refunded
  const activeDeposits = orders.reduce((sum, order) => {
    if (order.security_deposit_collected && !order.security_deposit_refunded) {
      return sum + (Number(order.security_deposit_amount) || 0);
    }
    return sum;
  }, 0);

  return {
    totalOrders,
    totalSpent,
    activeOrders,
    activeDeposits,
  };
}

/**
 * Validate phone number uniqueness at domain level
 * 
 * Business Rule: Phone number must be unique across all customers
 * 
 * @param supabase - Supabase client
 * @param phone - Phone number to validate (normalized to 10 digits)
 * @param excludeCustomerId - Optional customer ID to exclude (for updates)
 * @throws AppError if phone already exists
 * 
 * @example
 * ```typescript
 * await validateCustomerPhoneUniqueness(supabase, "1234567890", customerId);
 * ```
 */
export async function validateCustomerPhoneUniqueness(
  supabase: SupabaseClient,
  phone: string,
  excludeCustomerId?: string
): Promise<void> {
  // Normalize phone to 10 digits
  const normalizedPhone = phone.replace(/\D/g, "").slice(0, 10);

  if (normalizedPhone.length !== 10) {
    throw new AppError(
      "Phone number must be exactly 10 digits",
      ERROR_CODES.VALIDATION_ERROR,
      400
    );
  }

  // Query for existing customer with same phone
  let query = supabase
    .from("customers")
    .select("id, name")
    .eq("phone", normalizedPhone)
    .limit(1);

  // Exclude current customer if updating
  if (excludeCustomerId) {
    query = query.neq("id", excludeCustomerId);
  }

  const { data: existingCustomer, error: checkError } = await query.maybeSingle();

  if (checkError) {
    throw new AppError(
      "Failed to validate phone number uniqueness",
      ERROR_CODES.SERVER_ERROR,
      500
    );
  }

  if (existingCustomer) {
    throw new AppError(
      `Phone number already exists for customer "${existingCustomer.name}"`,
      ERROR_CODES.VALIDATION_ERROR,
      409
    );
  }
}

/**
 * Check if customer active status can be toggled (business rule)
 * 
 * Currently no restrictions - all customers can be toggled
 * Can be extended later if business rules change
 * 
 * @param customer - Customer to check
 * @returns True if can toggle (currently always true)
 * 
 * @example
 * ```typescript
 * if (!canToggleCustomerActiveStatus(customer)) {
 *   showToast("Cannot toggle active status", "error");
 * }
 * ```
 */
export function canToggleCustomerActiveStatus(customer: Customer): boolean {
  // Currently no restrictions - all customers can be toggled
  // Can be extended later if business rules change (e.g., cannot deactivate if has active orders)
  return true;
}

/**
 * Get error message for customer deactivation attempt
 * 
 * Currently no restrictions - returns null
 * Can be extended later if business rules change
 * 
 * @param customer - Customer being deactivated
 * @returns Error message or null if deactivation is allowed
 * 
 * @example
 * ```typescript
 * const errorMessage = getCustomerDeactivationErrorMessage(customer);
 * if (errorMessage) {
 *   showToast(errorMessage, "error");
 * }
 * ```
 */
export function getCustomerDeactivationErrorMessage(customer: Customer): string | null {
  // Currently no restrictions - all customers can be deactivated
  // Can be extended later if business rules change
  return null;
}

