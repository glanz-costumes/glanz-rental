/**
 * Validation Utilities (Backward Compatibility Layer)
 * 
 * @deprecated Order validation functions have been moved to @/domain/orders.
 * Please use @/domain/orders for new code.
 * 
 * This file re-exports order validation functions from the domain layer.
 * 
 * @module lib/utils/validation
 */

// Re-export order validation functions from domain layer
export {
  validateOrderItem,
  validateReturnedQuantity,
  validateDamageFee,
  validateDamageDescription,
  validateOrderDates,
  validateOrderCreation,
  determineOrderStatusFromReturns as determineOrderStatus,
} from "@/domain/orders";

// Keep non-order validation functions here if any
// (Currently all validation functions are order-related)
