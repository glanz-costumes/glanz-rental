/**
 * Customer-related constants for validation and configuration
 * 
 * @module lib/constants/customer
 */

/**
 * Validation constants for customer fields
 */
export const CUSTOMER_CONSTANTS = {
  NAME: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 200,
    PATTERN: /^[a-zA-Z\s\-'.,()]+$/,
  },
  PHONE: {
    LENGTH: 10, // Exactly 10 digits for Indian phone numbers
    PATTERN: /^\d{10}$/,
  },
  EMAIL: {
    MAX_LENGTH: 255,
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  ADDRESS: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 500,
  },
  ID_PROOF_NUMBER: {
    MIN_LENGTH: 1,
    MAX_LENGTH: 50,
  },
  ID_PROOF_TYPES: {
    AADHAR: "aadhar",
    PASSPORT: "passport",
    VOTER: "voter",
    OTHERS: "others",
  } as const,
  CUSTOMER_NUMBER: {
    PREFIX: "GLA",
    FORMAT: /^GLA-\d{5}$/, // Format: GLA-00001
  },
} as const;

/**
 * Error messages for customer validation
 */
export const CUSTOMER_ERROR_MESSAGES = {
  NAME_REQUIRED: "Customer name is required",
  NAME_TOO_SHORT: `Name must be at least ${CUSTOMER_CONSTANTS.NAME.MIN_LENGTH} character`,
  NAME_TOO_LONG: `Name must not exceed ${CUSTOMER_CONSTANTS.NAME.MAX_LENGTH} characters`,
  NAME_INVALID: "Name contains invalid characters. Only letters, spaces, hyphens, apostrophes, commas, periods, and parentheses are allowed",
  PHONE_REQUIRED: "Phone number is required",
  PHONE_INVALID: `Phone number must be exactly ${CUSTOMER_CONSTANTS.PHONE.LENGTH} digits`,
  EMAIL_INVALID: "Please enter a valid email address",
  EMAIL_TOO_LONG: `Email must not exceed ${CUSTOMER_CONSTANTS.EMAIL.MAX_LENGTH} characters`,
  ADDRESS_TOO_SHORT: `Address must be at least ${CUSTOMER_CONSTANTS.ADDRESS.MIN_LENGTH} character`,
  ADDRESS_TOO_LONG: `Address must not exceed ${CUSTOMER_CONSTANTS.ADDRESS.MAX_LENGTH} characters`,
  ID_PROOF_TYPE_INVALID: "Invalid ID proof type selected",
  ID_PROOF_NUMBER_REQUIRED: "ID proof number is required when ID proof type is selected",
  ID_PROOF_NUMBER_TOO_SHORT: `ID proof number must be at least ${CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MIN_LENGTH} character`,
  ID_PROOF_NUMBER_TOO_LONG: `ID proof number must not exceed ${CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MAX_LENGTH} characters`,
  CUSTOMER_NUMBER_INVALID: "Customer number format is invalid. Expected format: GLA-00001",
} as const;

/**
 * ID proof type labels for display
 */
export const ID_PROOF_LABELS: Record<string, string> = {
  aadhar: "Aadhar",
  passport: "Passport",
  voter: "Voter ID",
  others: "Others",
} as const;

