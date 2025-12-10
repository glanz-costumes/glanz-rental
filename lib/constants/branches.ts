/**
 * Branch-related constants for validation and configuration
 * 
 * @module lib/constants/branches
 */

/**
 * Validation constants for branch fields
 */
export const BRANCH_CONSTANTS = {
  NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 100,
    PATTERN: /^[a-zA-Z0-9\s\-_&.,()]+$/,
  },
  ADDRESS: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 500,
  },
  PHONE: {
    PATTERN: /^\+?[\d\s\-()]{10,20}$/,
    MIN_LENGTH: 10,
    MAX_LENGTH: 20,
  },
} as const;

/**
 * Error messages for branch validation
 */
export const BRANCH_ERROR_MESSAGES = {
  NAME_REQUIRED: "Branch name is required",
  NAME_TOO_SHORT: `Branch name must be at least ${BRANCH_CONSTANTS.NAME.MIN_LENGTH} character`,
  NAME_TOO_LONG: `Branch name must not exceed ${BRANCH_CONSTANTS.NAME.MAX_LENGTH} characters`,
  NAME_INVALID: "Branch name contains invalid characters",
  ADDRESS_REQUIRED: "Branch address is required",
  ADDRESS_TOO_SHORT: `Address must be at least ${BRANCH_CONSTANTS.ADDRESS.MIN_LENGTH} character`,
  ADDRESS_TOO_LONG: `Address must not exceed ${BRANCH_CONSTANTS.ADDRESS.MAX_LENGTH} characters`,
  PHONE_INVALID: "Phone number format is invalid. Use format: +91 98765 43210",
  PHONE_TOO_SHORT: `Phone number must be at least ${BRANCH_CONSTANTS.PHONE.MIN_LENGTH} digits`,
  PHONE_TOO_LONG: `Phone number must not exceed ${BRANCH_CONSTANTS.PHONE.MAX_LENGTH} characters`,
} as const;

