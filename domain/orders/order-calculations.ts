/**
 * Order Calculations Domain
 * 
 * Pure calculation functions for order-related computations.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/orders/order-calculations
 */

import type { Order, OrderItem } from "@/lib/types";

/**
 * Calculate deposit balance
 * Balance = Total Collected - Total Refunded
 * 
 * @param order - The order
 * @param transactions - Optional transaction array
 * @returns Deposit balance
 * 
 * @example
 * ```typescript
 * const balance = calculateDepositBalance(order, transactions);
 * ```
 */
export function calculateDepositBalance(
  order: Order,
  transactions?: Array<{ type: string; amount: number }>
): number {
  if (transactions && transactions.length > 0) {
    const totalCollected = transactions
      .filter((t) => t.type === "deposit_collect")
      .reduce((sum, t) => sum + t.amount, 0);

    const totalRefunded = transactions
      .filter((t) => t.type === "deposit_refund")
      .reduce((sum, t) => sum + t.amount, 0);

    return Math.max(0, totalCollected - totalRefunded);
  }

  // Fallback to order fields if no transactions
  const collected = order.security_deposit_amount || 0;
  const refunded = order.security_deposit_refunded_amount || 0;
  return Math.max(0, collected - refunded);
}

/**
 * Calculate damage fee due amount
 * Due = Total Damage Fees - Total Collected Against Damage
 * 
 * @param order - The order
 * @param transactions - Optional transaction array
 * @returns Damage fee due amount
 * 
 * @example
 * ```typescript
 * const damageDue = calculateDamageDue(order, transactions);
 * ```
 */
export function calculateDamageDue(
  order: Order,
  transactions?: Array<{ type: string; amount: number }>
): number {
  const totalDamageFees = order.damage_fee_total || 0;

  if (transactions && transactions.length > 0) {
    const totalCollected = transactions
      .filter((t) => t.type === "damage_collect")
      .reduce((sum, t) => sum + t.amount, 0);

    return Math.max(0, totalDamageFees - totalCollected);
  }

  // Fallback to order fields (damage_fee_collected may not exist in type, use any cast)
  const collected = (order as any).damage_fee_collected || 0;
  return Math.max(0, totalDamageFees - collected);
}

/**
 * Calculate line total for an order item
 * Line Total = Quantity × Price Per Day
 * 
 * Note: Days are NOT multiplied in line_total calculation
 * The line_total represents the base rental amount per item
 * 
 * @param quantity - Item quantity
 * @param pricePerDay - Price per day
 * @returns Line total
 * 
 * @example
 * ```typescript
 * const lineTotal = calculateLineTotal(2, 500);
 * // Returns: 1000
 * ```
 */
export function calculateLineTotal(quantity: number, pricePerDay: number): number {
  return quantity * pricePerDay;
}

/**
 * Calculate subtotal from order items
 * Subtotal = Sum of all item line_totals
 * 
 * @param items - Array of order items
 * @returns Subtotal amount
 * 
 * @example
 * ```typescript
 * const subtotal = calculateSubtotal(order.items);
 * ```
 */
export function calculateSubtotal(items: OrderItem[]): number {
  if (!items || items.length === 0) return 0;
  return items.reduce((sum, item) => {
    const lineTotal = item.line_total || calculateLineTotal(item.quantity, item.price_per_day);
    return sum + lineTotal;
  }, 0);
}

/**
 * Calculate GST amount
 * 
 * @param subtotal - Subtotal amount
 * @param gstRate - GST rate as percentage (e.g., 5.00 for 5%)
 * @param gstIncluded - Whether GST is included in subtotal
 * @returns GST amount
 * 
 * @example
 * ```typescript
 * const gstAmount = calculateGst(1000, 5.00, false);
 * // Returns: 50 (5% of 1000)
 * ```
 */
export function calculateGst(
  subtotal: number,
  gstRate: number,
  gstIncluded: boolean
): number {
  if (gstIncluded) {
    // GST is included in subtotal, extract it
    const gstRateDecimal = gstRate / 100;
    return Math.round((subtotal * gstRateDecimal) / (1 + gstRateDecimal) * 100) / 100;
  } else {
    // GST is added to subtotal
    const gstRateDecimal = gstRate / 100;
    return Math.round(subtotal * gstRateDecimal * 100) / 100;
  }
}

/**
 * Calculate grand total (subtotal + GST)
 * 
 * @param subtotal - Subtotal amount
 * @param gstEnabled - Whether GST is enabled
 * @param gstRate - GST rate as percentage
 * @param gstIncluded - Whether GST is included in subtotal
 * @returns Grand total
 * 
 * @example
 * ```typescript
 * const grandTotal = calculateGrandTotal(1000, true, 5.00, false);
 * // Returns: 1050 (1000 + 50 GST)
 * ```
 */
export function calculateGrandTotal(
  subtotal: number,
  gstEnabled: boolean,
  gstRate: number,
  gstIncluded: boolean
): number {
  if (!gstEnabled) {
    return Math.round(subtotal * 100) / 100;
  }

  if (gstIncluded) {
    // GST is already included in subtotal
    return Math.round(subtotal * 100) / 100;
  } else {
    // Add GST to subtotal
    const gstAmount = calculateGst(subtotal, gstRate, false);
    return Math.round((subtotal + gstAmount) * 100) / 100;
  }
}

/**
 * Calculate net refundable amount
 * Refundable = Deposit Balance - Rental - GST - Damage Fees - Late Fees
 * Returns positive number if refund due, negative if collection needed, 0 if settled
 * 
 * @param order - The order
 * @returns Refundable amount (positive = refund due, negative = collection needed)
 * 
 * @example
 * ```typescript
 * const refundable = calculateRefundableAmount(order);
 * if (refundable > 0) {
 *   // Refund due
 * }
 * ```
 */
export function calculateRefundableAmount(order: Order): number {
  const depositBalance = (order as any).deposit_balance || calculateDepositBalance(order);
  const rentalAmount = order.subtotal || order.total_amount || 0;
  const gstAmount = order.gst_amount || 0;
  const damageFees = order.damage_fee_total || 0;
  const lateFees = order.late_fee || 0;

  return depositBalance - rentalAmount - gstAmount - damageFees - lateFees;
}

/**
 * Check if additional amount needs to be collected
 * This happens when deductions exceed the deposit
 * 
 * @param order - The order
 * @returns True if additional collection is needed
 * 
 * @example
 * ```typescript
 * if (needsAdditionalCollection(order)) {
 *   // Show collection UI
 * }
 * ```
 */
export function needsAdditionalCollection(order: Order): boolean {
  const refundable = calculateRefundableAmount(order);
  return refundable < -0.01; // Negative balance means customer owes money
}

/**
 * Calculate amount to collect (if negative balance)
 * 
 * @param order - The order
 * @returns Amount to collect (0 if no collection needed)
 * 
 * @example
 * ```typescript
 * const amountToCollect = getAmountToCollect(order);
 * ```
 */
export function getAmountToCollect(order: Order): number {
  const refundable = calculateRefundableAmount(order);
  return refundable < 0 ? Math.abs(refundable) : 0;
}

/**
 * Calculate recommended security deposit amount based on order total
 * 
 * Default: 30% of order total, minimum ₹500
 * 
 * @param orderTotal - The order total amount (subtotal + GST)
 * @returns Recommended security deposit amount
 * 
 * @example
 * ```typescript
 * const recommended = calculateRecommendedDeposit(1000);
 * // Returns: 500 (30% of 1000, but minimum is 500)
 * ```
 */
export function calculateRecommendedDeposit(orderTotal: number): number {
  // Default: 30% of order total, minimum ₹500
  const percentage = 0.30;
  const minimum = 500;
  const calculated = orderTotal * percentage;
  return Math.max(minimum, Math.round(calculated));
}

/**
 * Format currency for display (Indian Rupees)
 * 
 * @param amount - Amount to format
 * @returns Formatted currency string
 * 
 * @example
 * ```typescript
 * const formatted = formatCurrency(1000.50);
 * // Returns: "₹1,000.50"
 * ```
 */
export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

