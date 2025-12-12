/**
 * Order Validation Domain
 * 
 * Pure validation functions for order data.
 * These functions contain no UI, API, or database dependencies.
 * 
 * @module domain/orders/order-validation
 */

/**
 * Validate order item
 * 
 * @param item - Order item to validate
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateOrderItem(item);
 * if (!validation.isValid) {
 *   showError(validation.error);
 * }
 * ```
 */
export function validateOrderItem(item: {
  quantity?: number;
  price_per_day?: number;
  product_name?: string;
  photo_url?: string;
}): { isValid: boolean; error?: string } {
  if (!item.quantity || item.quantity <= 0) {
    return { isValid: false, error: "Item quantity must be greater than 0" };
  }

  if (!item.price_per_day || item.price_per_day <= 0) {
    return { isValid: false, error: "Item price per day must be greater than 0" };
  }

  if (!item.product_name || item.product_name.trim().length === 0) {
    return { isValid: false, error: "Item product name is required" };
  }

  if (!item.photo_url || item.photo_url.trim().length === 0) {
    return { isValid: false, error: "Item photo is required" };
  }

  if (item.photo_url.startsWith("blob:")) {
    return { isValid: false, error: "Item photo is still uploading. Please wait." };
  }

  return { isValid: true };
}

/**
 * Validate returned quantity
 * 
 * Rules:
 * - Must be a whole number (no decimals)
 * - Must be non-negative
 * - Cannot exceed original quantity
 * 
 * @param value - Input value (string)
 * @param maxQuantity - Maximum allowed quantity
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateReturnedQuantity("2.5", 5);
 * if (!validation.isValid) {
 *   showError(validation.error);
 * }
 * ```
 */
export function validateReturnedQuantity(
  value: string,
  maxQuantity: number
): { isValid: boolean; error?: string; clampedValue?: number } {
  // Handle null/undefined/empty
  if (!value || typeof value !== "string") {
    return { isValid: true, clampedValue: 0 };
  }
  
  // Check if input contains decimal point (not an integer)
  if (value.includes(".") || value.includes(",")) {
    return {
      isValid: false,
      error: "Returned quantity must be a whole number (no decimals)",
    };
  }

  const numValue = parseInt(value, 10);

  // Check if input is valid integer
  if (isNaN(numValue) || value.trim() === "" || !Number.isInteger(numValue)) {
    if (value.trim() === "" || isNaN(numValue)) {
      return { isValid: true, clampedValue: 0 };
    }
    return { isValid: false, error: "Returned quantity must be a valid number" };
  }

  // Clamp value: 0 <= returned_quantity <= quantity
  const clampedValue = Math.max(0, Math.min(numValue, maxQuantity));

  if (numValue > maxQuantity) {
    return {
      isValid: false,
      error: `Returned quantity cannot exceed ${maxQuantity} (original quantity)`,
      clampedValue,
    };
  }

  if (numValue < 0) {
    return {
      isValid: false,
      error: "Returned quantity cannot be negative",
      clampedValue,
    };
  }

  return { isValid: true, clampedValue };
}

/**
 * Validate damage fee
 * 
 * Rules:
 * - Must be non-negative
 * 
 * @param value - Input value (string)
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateDamageFee("-100");
 * if (!validation.isValid) {
 *   showError(validation.error);
 * }
 * ```
 */
export function validateDamageFee(value: string): {
  isValid: boolean;
  error?: string;
  clampedValue?: number;
} {
  const numValue = parseFloat(value) || 0;

  // Show error if negative value entered
  if (numValue < 0) {
    return {
      isValid: false,
      error: "Damage fee cannot be negative",
      clampedValue: 0,
    };
  }

  return { isValid: true, clampedValue: numValue };
}

/**
 * Validate damage description
 * 
 * Rules:
 * - Required if damage fee > 0
 * 
 * @param damageFee - Damage fee amount
 * @param description - Damage description
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateDamageDescription(100, "");
 * if (!validation.isValid) {
 *   showError(validation.error);
 * }
 * ```
 */
export function validateDamageDescription(
  damageFee: number,
  description: string
): { isValid: boolean; error?: string } {
  if (damageFee > 0 && (!description || description.trim().length === 0)) {
    return {
      isValid: false,
      error: "Damage description is required when damage fee is greater than 0",
    };
  }

  return { isValid: true };
}

/**
 * Validate order dates
 * 
 * Rules:
 * - End date must be after start date
 * - Minimum rental duration (1 hour)
 * 
 * @param startDate - Start date
 * @param endDate - End date
 * @param minDurationHours - Minimum duration in hours (default: 1)
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateOrderDates(startDate, endDate);
 * if (!validation.isValid) {
 *   showError(validation.error);
 * }
 * ```
 */
export function validateOrderDates(
  startDate: Date | string,
  endDate: Date | string,
  minDurationHours: number = 1
): { isValid: boolean; error?: string } {
  const start = typeof startDate === "string" ? new Date(startDate) : startDate;
  const end = typeof endDate === "string" ? new Date(endDate) : endDate;

  if (end <= start) {
    return {
      isValid: false,
      error: "End date must be after start date",
    };
  }

  const durationHours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
  if (durationHours < minDurationHours) {
    return {
      isValid: false,
      error: `Minimum rental duration is ${minDurationHours} hour(s)`,
    };
  }

  return { isValid: true };
}

/**
 * Validate order creation data
 * 
 * @param data - Order creation data
 * @returns Validation result
 * 
 * @example
 * ```typescript
 * const validation = validateOrderCreation(orderData);
 * if (!validation.isValid) {
 *   showErrors(validation.errors);
 * }
 * ```
 */
export function validateOrderCreation(data: {
  customerId?: string | null;
  items?: Array<{ quantity?: number; price_per_day?: number; product_name?: string; photo_url?: string }>;
  startDate?: Date | string;
  endDate?: Date | string;
  totalAmount?: number;
  calculatedTotal?: number;
  maxOrderAmount?: number;
}): { isValid: boolean; errors?: string[] } {
  const errors: string[] = [];

  // Validate customer
  if (!data.customerId) {
    errors.push("Customer is required");
  }

  // Validate items
  if (!data.items || data.items.length === 0) {
    errors.push("At least one item is required");
  } else {
    data.items.forEach((item, index) => {
      const itemValidation = validateOrderItem(item);
      if (!itemValidation.isValid) {
        errors.push(`Item ${index + 1}: ${itemValidation.error}`);
      }
    });
  }

  // Validate dates
  if (data.startDate && data.endDate) {
    const dateValidation = validateOrderDates(data.startDate, data.endDate);
    if (!dateValidation.isValid) {
      errors.push(dateValidation.error!);
    }
  }

  // Validate total amount calculation
  if (data.totalAmount !== undefined && data.calculatedTotal !== undefined) {
    const tolerance = 0.01;
    if (Math.abs(data.totalAmount - data.calculatedTotal) > tolerance) {
      errors.push("Order total calculation mismatch. Please refresh and try again.");
    }
  }

  // Validate maximum order amount
  if (data.maxOrderAmount && data.totalAmount && data.totalAmount > data.maxOrderAmount) {
    errors.push(
      `Order total (₹${data.totalAmount.toLocaleString()}) exceeds maximum allowed amount (₹${data.maxOrderAmount.toLocaleString()}). Please reduce items or quantities.`
    );
  }

  return {
    isValid: errors.length === 0,
    errors: errors.length > 0 ? errors : undefined,
  };
}

/**
 * Determines order status based on return state
 * Priority: completed > flagged > partially_returned > current status
 * 
 * @param items - Array of order items with return information
 * @param currentStatus - Current order status
 * @returns Calculated order status
 * 
 * @example
 * ```typescript
 * const newStatus = determineOrderStatusFromReturns(items, "active");
 * ```
 */
export function determineOrderStatusFromReturns(
  items: Array<{
    return_status?: string;
    returned_quantity?: number;
    quantity: number;
    damage_fee?: number;
    damage_description?: string;
  }>,
  currentStatus: string
): "completed" | "flagged" | "partially_returned" | string {
  // Check if all items are fully returned
  const allReturned = items.every((item) => {
    const returnedQty = item.returned_quantity ?? 0;
    return item.return_status === "returned" && returnedQty === item.quantity;
  });

  // Check for missing items
  const hasMissing = items.some((item) => item.return_status === "missing");

  // Check for items not yet returned
  const hasNotReturned = items.some((item) => {
    const returnedQty = item.returned_quantity ?? 0;
    return (!item.return_status || item.return_status === "not_yet_returned") && returnedQty === 0;
  });

  // Check for partial returns
  const hasPartialReturns = items.some((item) => {
    const returnedQty = item.returned_quantity ?? 0;
    return returnedQty > 0 && returnedQty < item.quantity;
  });

  // Check for damage
  const hasDamage = items.some((item) => {
    const damageFee = item.damage_fee ?? 0;
    return damageFee > 0 || (item.damage_description && item.damage_description.trim().length > 0);
  });

  // Priority 1: All items fully returned, no damage, no missing → completed
  if (allReturned && !hasPartialReturns && !hasDamage && !hasMissing) {
    return "completed";
  }

  // Priority 2: Any damage OR partial returns OR missing items → flagged
  if (hasDamage || hasPartialReturns || hasMissing) {
    return "flagged";
  }

  // Priority 3: Some items returned but no damage and no missing → partially_returned
  if (!hasNotReturned && !allReturned) {
    return "partially_returned";
  }

  // Priority 4: No items returned yet → keep current status
  return currentStatus;
}

