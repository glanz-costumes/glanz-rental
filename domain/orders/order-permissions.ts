/**
 * Order Permissions Domain
 * 
 * Pure permission/authorization logic for order management.
 * These functions determine what actions users can perform on orders.
 * 
 * @module domain/orders/order-permissions
 */

import type { Order, OrderItem } from "@/lib/types";
import { differenceInMinutes } from "date-fns";

/**
 * Check if an order can be cancelled
 * 
 * Business Rules:
 * - Scheduled orders: Can cancel anytime until they become ongoing
 * - Active orders: Can cancel only within 10 minutes of becoming active
 * - Partially returned orders: Cannot cancel
 * - Flagged orders: Cannot cancel
 * - Completed/Cancelled orders: Cannot cancel
 * 
 * @param order - The order to check
 * @returns True if order can be cancelled
 * 
 * @example
 * ```typescript
 * const canCancel = canCancelOrder(order);
 * if (canCancel) {
 *   // Show cancel button
 * }
 * ```
 */
export function canCancelOrder(order: Order): boolean {
  const status = order.status;

  // Already cancelled or completed orders cannot be cancelled
  if (status === "cancelled" || status === "completed") {
    return false;
  }

  // Partially returned orders cannot be cancelled
  if (status === "partially_returned") {
    return false;
  }

  // Flagged orders (with damage/partial returns) cannot be cancelled
  if (status === "flagged") {
    return false;
  }

  // Check if any items have been returned (even if status isn't partially_returned yet)
  // This prevents cancellation if user has started returning items
  const items = order.items || [];
  const hasReturnedItems = items.some((item: OrderItem) => {
    const returnedQty = item.returned_quantity ?? 0;
    const damageFee = item.damage_fee ?? 0;
    // If any item has been returned or has damage, order cannot be cancelled
    return returnedQty > 0 || damageFee > 0 || item.return_status === "returned";
  });

  if (hasReturnedItems) {
    return false;
  }

  // Scheduled orders can be cancelled anytime (until they become ongoing)
  if (status === "scheduled") {
    return true;
  }

  // Ongoing orders can be cancelled only within 10 minutes of becoming active
  if (status === "active") {
    const createdAt = new Date(order.created_at);
    const now = new Date();
    const startDatetime = order.start_datetime ? new Date(order.start_datetime) : null;

    // Determine when the order actually became active
    // For orders created directly as "active": use created_at (when order was created)
    // For scheduled orders that were started: use start_datetime (when "Start Rental" was clicked)
    // Rule: If start_datetime is significantly before created_at (more than 1 hour),
    //       it means the order was created with a past start_date, so use created_at instead
    let activeSinceDate: Date;

    if (startDatetime) {
      const timeDiffBetweenStartAndCreated = Math.abs(startDatetime.getTime() - createdAt.getTime());
      const oneHourInMs = 60 * 60 * 1000;

      // If start_datetime is more than 1 hour before created_at, it means the order
      // was created with a start_date in the past, so use created_at instead
      if (startDatetime < createdAt && timeDiffBetweenStartAndCreated > oneHourInMs) {
        // Order was created with a past start_date - use created_at
        activeSinceDate = createdAt;
      } else if (startDatetime > createdAt) {
        // start_datetime is in the future (shouldn't happen for active orders) - use created_at
        activeSinceDate = createdAt;
      } else {
        // start_datetime is close to or equal to created_at - use start_datetime
        // This handles scheduled orders that were started via "Start Rental"
        activeSinceDate = startDatetime;
      }
    } else {
      // No start_datetime - use created_at
      activeSinceDate = createdAt;
    }

    // Calculate minutes since order became active
    const minutesSinceActive = differenceInMinutes(now, activeSinceDate);

    // Can cancel if less than 10 minutes since becoming active
    return minutesSinceActive <= 10;
  }

  // Other statuses (pending_return) cannot be cancelled
  return false;
}

/**
 * Check if a scheduled order can be edited
 * 
 * A scheduled order is editable if:
 * 1. Order status is "scheduled"
 * 2. Start datetime is in the future (hasn't started yet)
 * 
 * Once the rental has started (start_datetime <= now), the order becomes
 * "ongoing" and structural edits (adding/removing items) should be blocked.
 * 
 * @param order - The order to check
 * @returns True if the scheduled order can be edited, false otherwise
 * 
 * @example
 * ```typescript
 * const canEdit = canEditScheduledOrder(order);
 * if (canEdit) {
 *   // Show edit button
 * }
 * ```
 */
export function canEditScheduledOrder(order: Order): boolean {
  // Must be a scheduled order
  if (order.status !== "scheduled") {
    return false;
  }

  // Get start datetime (prefer start_datetime, fallback to start_date)
  const startDateTime = (order as any).start_datetime || order.start_date;
  if (!startDateTime) {
    return false; // No start date means invalid order
  }

  const startDate = new Date(startDateTime);
  const now = new Date();

  // Order can be edited if start datetime is in the future
  // Use > instead of >= to allow editing up until the exact start moment
  return startDate > now;
}

/**
 * Check if deposit can be refunded
 * 
 * Requirements:
 * - Deposit was collected
 * - Items have been returned (at least partially)
 * - There is a positive refundable balance
 * 
 * @param order - The order to check
 * @param refundableAmount - Calculated refundable amount (optional, will calculate if not provided)
 * @returns True if deposit can be refunded
 * 
 * @example
 * ```typescript
 * const canRefund = canRefundDeposit(order);
 * ```
 */
export function canRefundDeposit(order: Order, refundableAmount?: number): boolean {
  // Must have collected deposit
  if (!order.security_deposit_collected && !(order as any).deposit_balance) {
    return false;
  }

  // Must have some items returned or order completed/cancelled/flagged
  const hasReturns =
    order.status === "completed" ||
    order.status === "cancelled" ||
    order.status === "partially_returned" ||
    order.status === "flagged" ||
    order.items?.some(
      (item: any) =>
        item.return_status === "returned" ||
        (item.returned_quantity && item.returned_quantity > 0)
    );

  if (!hasReturns) {
    return false;
  }

  // Must have positive balance to refund
  // If refundableAmount not provided, use a simple check
  if (refundableAmount !== undefined) {
    return refundableAmount > 0.01; // Use epsilon for floating point
  }

  // Simple check: if deposit_balance exists and is positive
  const balance = (order as any).deposit_balance || 0;
  return balance > 0.01;
}

/**
 * Check if order can be started (from scheduled to active)
 * 
 * @param order - The order to check
 * @returns True if order can be started
 * 
 * @example
 * ```typescript
 * const canStart = canStartRental(order);
 * ```
 */
export function canStartRental(order: Order): boolean {
  // Only scheduled orders can be started
  if (order.status !== "scheduled") {
    return false;
  }

  // Check if start date has arrived (or is in the past)
  const startDateTime = (order as any).start_datetime || order.start_date;
  if (!startDateTime) {
    return false;
  }

  const startDate = new Date(startDateTime);
  const now = new Date();

  // Can start if start date is now or in the past
  return startDate <= now;
}

/**
 * Check if order can be edited (billing only or full edit)
 * 
 * @param order - The order to check
 * @param currentUserRole - Optional current user's role (super_admin gets full edit on any order)
 * @returns Object with canEdit and editMode properties
 * 
 * @example
 * ```typescript
 * const { canEdit, editMode } = canEditOrder(order, user?.role);
 * if (canEdit) {
 *   // Show edit button with appropriate mode
 * }
 * ```
 */
export function canEditOrder(order: Order, currentUserRole?: string): {
  canEdit: boolean;
  editMode: "full" | "billing" | null;
} {
  // Super admin can edit any order (full edit mode)
  if (currentUserRole === "super_admin") {
    return { canEdit: true, editMode: "full" };
  }

  // Cancelled and completed orders cannot be edited
  if (order.status === "cancelled" || order.status === "completed") {
    return { canEdit: false, editMode: null };
  }

  // Scheduled orders can be fully edited if start date is in future
  if (order.status === "scheduled") {
    const canEditFull = canEditScheduledOrder(order);
    return {
      canEdit: canEditFull,
      editMode: canEditFull ? "full" : null,
    };
  }

  // Active orders can only have billing edited (dates, invoice number)
  if (order.status === "active" || order.status === "pending_return") {
    return { canEdit: true, editMode: "billing" };
  }

  // Other statuses cannot be edited
  return { canEdit: false, editMode: null };
}

/**
 * Check if order can be deleted (super admin only)
 * 
 * Business Rules:
 * - Only super_admin can delete orders
 * - Super admin can delete ANY order (ongoing, late, scheduled, completed, etc.)
 * 
 * @param order - The order to check
 * @param currentUserRole - Current user's role
 * @returns True if order can be deleted
 * 
 * @example
 * ```typescript
 * const canDelete = canDeleteOrder(order, user.role);
 * if (canDelete) {
 *   // Show delete button
 * }
 * ```
 */
export function canDeleteOrder(
  order: Order,
  currentUserRole: string
): boolean {
  // Only super admin can delete
  if (currentUserRole !== "super_admin") {
    return false;
  }

  // Super admin can delete any order regardless of status
  return true;
}

