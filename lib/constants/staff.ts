/**
 * Staff-related constants for validation and configuration
 * 
 * @module lib/constants/staff
 */

/**
 * Validation constants for staff fields
 */
export const STAFF_CONSTANTS = {
  EMAIL: {
    MAX_LENGTH: 255,
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  PASSWORD: {
    MIN_LENGTH: 8,
    MAX_LENGTH: 128,
  },
  FULL_NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 200,
    PATTERN: /^[a-zA-Z\s\-'.,()]+$/,
  },
  PHONE: {
    MIN_LENGTH: 10,
    MAX_LENGTH: 20,
    PATTERN: /^\+?[\d\s\-()]{10,20}$/,
  },
  USERNAME: {
    MIN_LENGTH: 3,
    MAX_LENGTH: 100,
    // ✅ FIX: Accept email format (username often defaults to email)
    PATTERN: /^[a-zA-Z0-9_\-@.]+$/,
  },
  ROLES: {
    SUPER_ADMIN: "super_admin",
    BRANCH_ADMIN: "branch_admin",
    STAFF: "staff",
  },
} as const;

/**
 * Error messages for staff validation
 */
export const STAFF_ERROR_MESSAGES = {
  EMAIL_REQUIRED: "Email is required",
  EMAIL_INVALID: "Please enter a valid email address",
  EMAIL_TOO_LONG: `Email must not exceed ${STAFF_CONSTANTS.EMAIL.MAX_LENGTH} characters`,
  PASSWORD_REQUIRED: "Password is required",
  PASSWORD_TOO_SHORT: `Password must be at least ${STAFF_CONSTANTS.PASSWORD.MIN_LENGTH} characters`,
  PASSWORD_TOO_LONG: `Password must not exceed ${STAFF_CONSTANTS.PASSWORD.MAX_LENGTH} characters`,
  CONFIRM_PASSWORD_REQUIRED: "Please confirm your password",
  PASSWORDS_DO_NOT_MATCH: "Passwords do not match",
  FULL_NAME_REQUIRED: "Full name is required",
  FULL_NAME_TOO_SHORT: `Full name must be at least ${STAFF_CONSTANTS.FULL_NAME.MIN_LENGTH} character`,
  FULL_NAME_TOO_LONG: `Full name must not exceed ${STAFF_CONSTANTS.FULL_NAME.MAX_LENGTH} characters`,
  FULL_NAME_INVALID: "Full name contains invalid characters",
  PHONE_INVALID: "Phone number format is invalid",
  PHONE_TOO_SHORT: `Phone number must be at least ${STAFF_CONSTANTS.PHONE.MIN_LENGTH} digits`,
  PHONE_TOO_LONG: `Phone number must not exceed ${STAFF_CONSTANTS.PHONE.MAX_LENGTH} characters`,
  ROLE_REQUIRED: "Role is required",
  ROLE_INVALID: "Invalid role selected",
  BRANCH_REQUIRED: "Branch selection is required for this role",
  USERNAME_INVALID: "Username can only contain letters, numbers, hyphens, and underscores",
  USERNAME_TOO_SHORT: `Username must be at least ${STAFF_CONSTANTS.USERNAME.MIN_LENGTH} characters`,
  USERNAME_TOO_LONG: `Username must not exceed ${STAFF_CONSTANTS.USERNAME.MAX_LENGTH} characters`,
} as const;

