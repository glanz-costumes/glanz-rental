/**
 * Order Calculation Utilities (Backward Compatibility Layer)
 * 
 * @deprecated This file is kept for backward compatibility.
 * Please use @/domain/orders instead for new code.
 * 
 * This file re-exports functions from the domain layer.
 * 
 * @module lib/utils/order-calculations
 */

// Re-export from domain layer for backward compatibility
export {
  calculateDepositBalance,
  calculateDamageDue,
  calculateLineTotal,
  calculateSubtotal,
  calculateGst,
  calculateGrandTotal,
  calculateRefundableAmount,
  needsAdditionalCollection,
  getAmountToCollect,
  calculateRecommendedDeposit,
  formatCurrency,
  isOrderLate,
  getOrderType,
  determineOrderStatus,
  getStatusLabel,
  canEditScheduledOrder,
} from "@/domain/orders";
