/**
 * Order Business Rules Domain
 * 
 * Pure business rules and logic for order management.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/orders/order-rules
 */

/**
 * Determine initial order status based on start date/time
 * 
 * Business Rules:
 * - If start time is within next hour: "active"
 * - Otherwise: "scheduled"
 * 
 * @param startDate - Order start date/time
 * @returns Initial order status
 * 
 * @example
 * ```typescript
 * const status = determineInitialStatus(new Date("2024-12-25T10:00:00"));
 * // Returns: "active" or "scheduled"
 * ```
 */
export function determineInitialStatus(startDate: Date | string): "active" | "scheduled" {
  const now = new Date();
  const startDateTime = typeof startDate === "string" ? new Date(startDate) : startDate;
  const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

  // If start time is within next hour, mark as active
  // Otherwise mark as scheduled
  return startDateTime <= oneHourFromNow ? "active" : "scheduled";
}

/**
 * Calculate rental duration in days
 * 
 * @param startDate - Rental start date
 * @param endDate - Rental end date
 * @returns Number of days
 * 
 * @example
 * ```typescript
 * const days = calculateRentalDuration(startDate, endDate);
 * ```
 */
export function calculateRentalDuration(
  startDate: Date | string,
  endDate: Date | string
): number {
  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const end = typeof endDate === "string" ? new Date(endDate) : endDate;

  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  return diffDays;
}

/**
 * Calculate rental duration in hours
 * 
 * @param startDate - Rental start date
 * @param endDate - Rental end date
 * @returns Number of hours
 * 
 * @example
 * ```typescript
 * const hours = calculateRentalDurationHours(startDate, endDate);
 * ```
 */
export function calculateRentalDurationHours(
  startDate: Date | string,
  endDate: Date | string
): number {
  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const end = typeof endDate === "string" ? new Date(endDate) : endDate;

  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffHours = Math.ceil(diffTime / (1000 * 60 * 60));

  return diffHours;
}

/**
 * Check if order is a booking (scheduled for future - tomorrow or later)
 * A booking is an order that starts after today (not including today)
 * 
 * @param startDate - The start date of the order
 * @returns True if the order starts after today
 * 
 * @example
 * ```typescript
 * const isBooking = isOrderBooking("2024-12-25");
 * ```
 */
export function isOrderBooking(startDate: string | Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const startDay = new Date(start);
  startDay.setHours(0, 0, 0, 0);

  return startDay > today;
}

/**
 * Get return status for an order item based on returned quantity
 * 
 * @param returnedQuantity - Quantity returned
 * @param totalQuantity - Total quantity
 * @returns Return status
 * 
 * @example
 * ```typescript
 * const status = getItemReturnStatus(2, 5);
 * // Returns: "returned" (partial return)
 * ```
 */
export function getItemReturnStatus(
  returnedQuantity: number,
  totalQuantity: number
): "not_yet_returned" | "returned" | "missing" {
  if (returnedQuantity === 0) {
    return "not_yet_returned";
  }

  if (returnedQuantity >= totalQuantity) {
    return "returned";
  }

  // Partial return is also considered "returned" for status purposes
  return "returned";
}

/**
 * Calculate total damage fee from items
 * 
 * @param items - Array of order items
 * @returns Total damage fee
 * 
 * @example
 * ```typescript
 * const totalDamage = calculateTotalDamageFee(order.items);
 * ```
 */
export function calculateTotalDamageFee(
  items: Array<{ damage_fee?: number }>
): number {
  if (!items || items.length === 0) return 0;
  return items.reduce((sum, item) => sum + (item.damage_fee || 0), 0);
}

/**
 * Check if order has any returned items
 * 
 * @param items - Array of order items
 * @returns True if any items have been returned
 * 
 * @example
 * ```typescript
 * if (hasReturnedItems(order.items)) {
 *   // Show return processing UI
 * }
 * ```
 */
export function hasReturnedItems(
  items: Array<{
    returned_quantity?: number;
    return_status?: string;
  }>
): boolean {
  if (!items || items.length === 0) return false;
  return items.some(
    (item) =>
      (item.returned_quantity && item.returned_quantity > 0) ||
      item.return_status === "returned"
  );
}

/**
 * Check if all items are returned
 * 
 * @param items - Array of order items
 * @returns True if all items are fully returned
 * 
 * @example
 * ```typescript
 * if (allItemsReturned(order.items)) {
 *   // Mark order as completed
 * }
 * ```
 */
export function allItemsReturned(
  items: Array<{
    returned_quantity?: number;
    quantity: number;
    return_status?: string;
  }>
): boolean {
  if (!items || items.length === 0) return false;
  return items.every((item) => {
    const returnedQty = item.returned_quantity ?? 0;
    return (
      item.return_status === "returned" && returnedQty >= item.quantity
    );
  });
}

/**
 * Check if order has partial returns
 * 
 * @param items - Array of order items
 * @returns True if some items are partially returned
 * 
 * @example
 * ```typescript
 * if (hasPartialReturns(order.items)) {
 *   // Show partial return warning
 * }
 * ```
 */
export function hasPartialReturns(
  items: Array<{
    returned_quantity?: number;
    quantity: number;
  }>
): boolean {
  if (!items || items.length === 0) return false;
  return items.some((item) => {
    const returnedQty = item.returned_quantity ?? 0;
    return returnedQty > 0 && returnedQty < item.quantity;
  });
}

/**
 * Check if order has damage fees
 * 
 * @param items - Array of order items
 * @returns True if any items have damage fees
 * 
 * @example
 * ```typescript
 * if (hasDamageFees(order.items)) {
 *   // Show damage fee warning
 * }
 * ```
 */
export function hasDamageFees(
  items: Array<{ damage_fee?: number }>
): boolean {
  if (!items || items.length === 0) return false;
  return items.some((item) => (item.damage_fee || 0) > 0);
}

