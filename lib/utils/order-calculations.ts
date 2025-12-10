// @ts-nocheck
/**
 * Order Calculation Utilities
 * Pure functions for order-related calculations
 * Centralized business logic to avoid duplication
 */

import { Order, OrderItem } from "@/lib/types";

/**
 * Calculate deposit balance
 * Balance = Total Collected - Total Refunded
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

    // Fallback to order fields
    const collected = order.damage_fee_collected || 0;
    return Math.max(0, totalDamageFees - collected);
}

/**
 * Determine order type based on start date
 * Returns 'scheduled' if start date is in the future, otherwise 'active'
 */
export function getOrderType(startDate: string | Date): "scheduled" | "active" {
    const start = typeof startDate === "string" ? new Date(startDate) : startDate;
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Reset time for date-only comparison

    const startDay = new Date(start);
    startDay.setHours(0, 0, 0, 0);

    return startDay > today ? "scheduled" : "active";
}

/**
 * Calculate net refundable amount
 * Refundable = Deposit Balance - Rental - GST - Damage Fees - Late Fees
 * Returns positive number if refund due, negative if collection needed, 0 if settled
 */
export function calculateRefundableAmount(order: Order): number {
    const depositBalance = order.deposit_balance || calculateDepositBalance(order);
    const rentalAmount = order.subtotal || order.total_amount || 0;
    const gstAmount = order.gst_amount || 0;
    const damageFees = order.damage_fee_total || 0;
    const lateFees = order.late_fee || 0;

    return depositBalance - rentalAmount - gstAmount - damageFees - lateFees;
}

/**
 * Check if deposit can be refunded
 * Requirements:
 * - Deposit was collected
 * - Items have been returned (at least partially)
 * - There is a positive refundable balance
 */
export function canRefundDeposit(order: Order): boolean {
    // Must have collected deposit
    if (!order.security_deposit_collected && !order.deposit_balance) {
        return false;
    }

    // Must have some items returned or order completed/cancelled
    const hasReturns =
        order.status === "completed" ||
        order.status === "cancelled" ||
        order.status === "partial" ||
        order.status === "partially_returned" ||
        order.items?.some(
            (item: any) =>
                item.return_status === "returned" ||
                (item.returned_quantity && item.returned_quantity > 0)
        );

    if (!hasReturns) {
        return false;
    }

    // Must have positive balance to refund
    const refundable = calculateRefundableAmount(order);
    return refundable > 0.01; // Use epsilon for floating point
}

/**
 * Check if additional amount needs to be collected
 * This happens when deductions exceed the deposit
 */
export function needsAdditionalCollection(order: Order): boolean {
    const refundable = calculateRefundableAmount(order);
    return refundable < -0.01; // Negative balance means customer owes money
}

/**
 * Calculate amount to collect (if negative balance)
 */
export function getAmountToCollect(order: Order): number {
    const refundable = calculateRefundableAmount(order);
    return refundable < 0 ? Math.abs(refundable) : 0;
}

/**
 * Determine order status based on current state
 * This is the canonical status determination logic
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
            const damageDue = calculateDamageDue(order);
            const hasDamage = (order.damage_fee_total || 0) > 0;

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
 * Get user-friendly status label
 */
export function getStatusLabel(status: string, orderType?: string): string {
    if (status === "scheduled") return "Scheduled";
    if (status === "active" && orderType === "active") return "Ongoing";
    if (status === "partial" || status === "partially_returned")
        return "Partial Return";
    if (status === "completed") return "Completed";
    if (status === "cancelled") return "Cancelled";
    if (status === "flagged") return "Review Required";
    if (status === "pending_return") return "Pending Return";
    return status;
}

/**
 * Format currency for display (Indian Rupees)
 */
export function formatCurrency(amount: number): string {
    return `₹${amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
}

/**
 * Check if order is late (past end date)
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
 * @returns true if the scheduled order can be edited, false otherwise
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
 * Calculate recommended security deposit amount based on order total
 * 
 * This is a helper function to suggest a security deposit amount when
 * the order total changes. The business logic can be customized here.
 * 
 * Common approaches:
 * - Fixed percentage of total (e.g., 20-50%)
 * - Fixed amount based on total range
 * - Minimum deposit amount
 * 
 * @param orderTotal - The order total amount (subtotal + GST)
 * @returns Recommended security deposit amount
 */
export function calculateRecommendedDeposit(orderTotal: number): number {
    // Default: 30% of order total, minimum ₹500
    const percentage = 0.30;
    const minimum = 500;
    const calculated = orderTotal * percentage;
    return Math.max(minimum, Math.round(calculated));
}
