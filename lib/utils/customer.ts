/**
 * Customer utility functions
 * 
 * @module lib/utils/customer
 */

import { CUSTOMER_CONSTANTS, ID_PROOF_LABELS } from "@/lib/constants/customer";
import type { Customer, Order } from "@/lib/types";

/**
 * Validate phone number format (exactly 10 digits, digits only)
 * 
 * @param phone - Phone number to validate
 * @returns True if phone number is valid (exactly 10 digits, contains only digits)
 * 
 * @example
 * ```typescript
 * validatePhone("1234567890"); // Returns: true
 * validatePhone("123-456-7890"); // Returns: false (contains non-digits)
 * validatePhone("12345"); // Returns: false (not 10 digits)
 * ```
 */
export function validatePhone(phone: string): boolean {
  // Check if string contains only digits
  if (!/^\d+$/.test(phone)) {
    return false;
  }
  return phone.length === CUSTOMER_CONSTANTS.PHONE.LENGTH;
}

/**
 * Get human-readable label for ID proof type
 * 
 * @param type - ID proof type
 * @returns Human-readable label or null if type is invalid
 * 
 * @example
 * ```typescript
 * getProofTypeLabel("aadhar"); // Returns: "Aadhar"
 * getProofTypeLabel("passport"); // Returns: "Passport"
 * getProofTypeLabel("invalid"); // Returns: null
 * ```
 */
export function getProofTypeLabel(type?: string | null): string | null {
  if (!type) return null;
  return ID_PROOF_LABELS[type] || null;
}

/**
 * Format customer number (GLA-00001)
 * 
 * @param number - Numeric part of customer number
 * @returns Formatted customer number string
 * 
 * @example
 * ```typescript
 * formatCustomerNumber(1); // Returns: "GLA-00001"
 * formatCustomerNumber(123); // Returns: "GLA-00123"
 * ```
 */
export function formatCustomerNumber(number: number): string {
  const paddedNumber = number.toString().padStart(5, "0");
  return `${CUSTOMER_CONSTANTS.CUSTOMER_NUMBER.PREFIX}-${paddedNumber}`;
}

/**
 * Parse customer number to extract numeric part
 * 
 * @param customerNumber - Formatted customer number (e.g., "GLA-00001")
 * @returns Numeric part or null if invalid format
 * 
 * @example
 * ```typescript
 * parseCustomerNumber("GLA-00001"); // Returns: 1
 * parseCustomerNumber("GLA-00123"); // Returns: 123
 * parseCustomerNumber("invalid"); // Returns: null
 * ```
 */
export function parseCustomerNumber(customerNumber: string): number | null {
  if (!CUSTOMER_CONSTANTS.CUSTOMER_NUMBER.FORMAT.test(customerNumber)) {
    return null;
  }
  const numericPart = customerNumber.split("-")[1];
  return parseInt(numericPart, 10) || null;
}

/**
 * Calculate customer statistics from orders
 * 
 * @deprecated This function has been moved to domain/customers/customers.rules.ts
 * Use `calculateCustomerStats` from `@/domain/customers` instead
 * 
 * @param orders - Array of customer orders
 * @returns Customer statistics object
 * 
 * @example
 * ```typescript
 * // Use domain function instead:
 * import { calculateCustomerStats } from "@/domain/customers";
 * const stats = calculateCustomerStats(orders);
 * ```
 */
export function calculateCustomerStats(orders: Order[] | undefined): {
  totalOrders: number;
  totalSpent: number;
  activeOrders: number;
  activeDeposits: number;
} {
  // Re-export from domain for backward compatibility
  // This will be removed in a future version
  const { calculateCustomerStats: domainCalculateStats } = require("@/domain/customers");
  return domainCalculateStats(orders);
}

/**
 * Normalize phone number to digits only (10 digits)
 * 
 * @param phone - Phone number to normalize
 * @returns Normalized phone number (10 digits) or empty string
 * 
 * @example
 * ```typescript
 * normalizePhone("123-456-7890"); // Returns: "1234567890"
 * normalizePhone("+91 1234567890"); // Returns: "1234567890"
 * ```
 */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(0, CUSTOMER_CONSTANTS.PHONE.LENGTH);
}

/**
 * Check if customer has active orders
 * 
 * @param orders - Array of customer orders
 * @returns True if customer has active orders
 * 
 * @example
 * ```typescript
 * hasActiveOrders(orders); // Returns: true or false
 * ```
 */
export function hasActiveOrders(orders: Order[] | undefined): boolean {
  if (!orders || orders.length === 0) return false;
  return orders.some(
    (order) => order.status === "active" || order.status === "pending_return"
  );
}

/**
 * Get customer's due amount from active orders
 * 
 * @param orders - Array of customer orders
 * @returns Total due amount
 * 
 * @example
 * ```typescript
 * getCustomerDues(orders); // Returns: 5000
 * ```
 */
export function getCustomerDues(orders: Order[] | undefined): number {
  if (!orders || orders.length === 0) return 0;
  
  return orders
    .filter((order) => order.status === "active" || order.status === "pending_return")
    .reduce((sum, order) => sum + (order.total_amount || 0), 0);
}

