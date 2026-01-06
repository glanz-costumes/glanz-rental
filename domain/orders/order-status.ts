/**
 * Order Status Domain
 * 
 * Pure business logic for order status determination and categorization.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/orders/order-status
 */

import type { Order, OrderItem } from "@/lib/types";
import { differenceInMinutes } from "date-fns";

/**
 * Determine order status based on current state
 * This is the canonical status determination logic
 * 
 * @param order - The order to check
 * @returns Calculated order status
 * 
 * @example
 * ```typescript
 * const status = determineOrderStatus(order);
 * // Returns: "completed" | "flagged" | "partially_returned" | "active" | "scheduled" | "cancelled"
 * ```
 */
export function determineOrderStatus(order: Order): string {
  // Cancelled remains cancelled
  if (order.status === "cancelled") {
    return "cancelled";
  }

  // Check if scheduled (future start date)
  const orderType = getOrderType(order.start_date);
  if (orderType === "scheduled" && order.status === "scheduled") {
    return "scheduled";
  }

  // Check return status
  const allItems = order.items || [];
  const hasItems = allItems.length > 0;

  if (hasItems) {
    const allReturned = allItems.every(
      (item: any) =>
        item.return_status === "returned" ||
        (item.returned_quantity && item.returned_quantity >= item.quantity)
    );

    const someReturned = allItems.some(
      (item: any) =>
        item.return_status === "returned" ||
        (item.returned_quantity && item.returned_quantity > 0)
    );

    // All items returned
    if (allReturned) {
      // Check if all fees are settled
      // Calculate damage due inline to avoid circular dependency
      const totalDamageFees = order.damage_fee_total || 0;
      const damageCollected = (order as any).damage_fee_collected || 0;
      const damageDue = Math.max(0, totalDamageFees - damageCollected);
      const hasDamage = totalDamageFees > 0;

      if (damageDue > 0.01) {
        // Damage fees still unpaid
        return "partial";
      }

      // Completed - check if had issues
      if (hasDamage || order.late_returned) {
        return "flagged"; // Completed with issues
      }

      return "completed";
    }

    // Some items returned
    if (someReturned) {
      return "partial";
    }
  }

  // Active rental
  return "active";
}

/**
 * Get order category for filtering and display
 * 
 * Categories:
 * - scheduled: Order is scheduled for future
 * - ongoing: Order is currently active
 * - late: Order is past end date
 * - returned: Order is completed
 * - cancelled: Order is cancelled
 * - partially_returned: Some items returned
 * - flagged: Order needs review (damage/partial returns)
 * 
 * @param order - The order to categorize
 * @returns Order category
 * 
 * @example
 * ```typescript
 * const category = getOrderCategory(order);
 * // Returns: "scheduled" | "ongoing" | "late" | "returned" | "cancelled" | "partially_returned" | "flagged"
 * ```
 */
export function getOrderCategory(
  order: Order
): "scheduled" | "ongoing" | "late" | "returned" | "cancelled" | "partially_returned" | "flagged" {
  // Fast path: Check status first (most common filter)
  const status = order.status;
  if (status === "cancelled") return "cancelled";
  if (status === "flagged") return "flagged";
  
  // Parse dates for late check
  const startDate = order.start_datetime || order.start_date;
  const endDate = order.end_datetime || order.end_date;
  const start = new Date(startDate);
  const end = new Date(endDate);
  const now = new Date();
  const isLate = end < now && (status === "active" || status === "pending_return" || status === "partially_returned");

  const items = order.items || [];
  
  if (items.length > 0) {
    // ✅ FIX: Check for partial returns FIRST (before flagged conditions)
    // This ensures orders with partial returns are categorized correctly
    const hasPartialQuantities = items.some((item: OrderItem) => {
      const returnedQty = item.returned_quantity ?? 0;
      const quantity = item.quantity ?? 0;
      return returnedQty > 0 && returnedQty < quantity;
    });
    
    const hasReturnedItems = items.some((item: OrderItem) => 
      item.return_status === "returned" || (item.returned_quantity ?? 0) > 0
    );
    const hasNotReturnedItems = items.some((item: OrderItem) =>
      !item.return_status || item.return_status === "not_yet_returned"
    );
    
    // Check if all items are fully returned
    const allItemsFullyReturned = items.length > 0 && items.every((item: OrderItem) => {
      const returnedQty = item.returned_quantity ?? 0;
      const quantity = item.quantity ?? 0;
      return returnedQty >= quantity || item.return_status === "returned";
    });
    
    // ✅ FIX: If order has partial returns (some items returned but not all), categorize as partially_returned
    if ((hasPartialQuantities || (hasReturnedItems && hasNotReturnedItems)) && !allItemsFullyReturned) {
      // Check for flagged conditions that override partial_returned
      const hasDamageFees = items.some((item: OrderItem) => (item.damage_fee || 0) > 0);
      const hasDamageTotal = (order.damage_fee_total || 0) > 0;
      const hasMissingItems = items.some((item: OrderItem) => item.return_status === "missing");
      
      // If has damage or missing items, it's flagged (more serious than partial return)
      if (hasDamageFees || hasDamageTotal || hasMissingItems) {
        return "flagged";
      }
      
      // If late, still show as partially_returned (not late) since it's a more specific state
      return "partially_returned";
    }
    
    // Check for flagged conditions (damage fees, missing items, or late returns)
    const hasDamageFees = items.some((item: OrderItem) => (item.damage_fee || 0) > 0);
    const hasDamageTotal = (order.damage_fee_total || 0) > 0;
    const hasLateReturn = order.late_returned === true;
    const hasMissingItems = items.some((item: OrderItem) => item.return_status === "missing");

    // If any flagged conditions exist, return flagged (regardless of status)
    if (hasDamageFees || hasDamageTotal || hasLateReturn || hasMissingItems) {
      return "flagged";
    }
  }

  // After checking flagged conditions, check completed status
  if (status === "completed") return "returned";

  // Scheduled orders remain scheduled until explicitly started
  if (status === "scheduled") {
    return "scheduled";
  }

  // Handle pending_return status - these are typically late orders
  if (status === "pending_return") {
    if (isLate) {
      return "late";
    }
    return "ongoing";
  }

  // Check if order is late
  if (isLate) return "late";
  if (status === "active") return "ongoing";

  // Default to ongoing
  return "ongoing";
}

/**
 * Get user-friendly status label
 * 
 * @param status - Order status
 * @param orderType - Optional order type (scheduled/active)
 * @returns User-friendly label
 * 
 * @example
 * ```typescript
 * const label = getStatusLabel("active", "active");
 * // Returns: "Ongoing"
 * ```
 */
export function getStatusLabel(status: string, orderType?: string): string {
  if (status === "scheduled") return "Scheduled";
  if (status === "active" && orderType === "active") return "Ongoing";
  if (status === "partial" || status === "partially_returned") return "Partial Return";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  if (status === "flagged") return "Review Required";
  if (status === "pending_return") return "Pending Return";
  return status;
}

/**
 * Check if order is late (past end date)
 * 
 * @param order - The order to check
 * @returns True if order is late
 * 
 * @example
 * ```typescript
 * const isLate = isOrderLate(order);
 * ```
 */
export function isOrderLate(order: Order): boolean {
  if (!order.end_date) return false;
  const endDate = new Date(order.end_date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Late if past end date and not completed
  return (
    endDate < today &&
    order.status !== "completed" &&
    order.status !== "cancelled"
  );
}

/**
 * Determine order type based on start date
 * Returns 'scheduled' if start date is in the future, otherwise 'active'
 * 
 * @param startDate - Order start date
 * @returns Order type
 * 
 * @example
 * ```typescript
 * const type = getOrderType("2024-12-25");
 * // Returns: "scheduled" or "active"
 * ```
 */
export function getOrderType(startDate: string | Date): "scheduled" | "active" {
  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const startDay = new Date(start);
  startDay.setHours(0, 0, 0, 0);

  return startDay > today ? "scheduled" : "active";
}

// Import calculateDamageDue from order-calculations to avoid circular dependency
import { calculateDamageDue } from "./order-calculations";

