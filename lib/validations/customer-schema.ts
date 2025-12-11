/**
 * Zod validation schema for customer forms
 * 
 * @module lib/validations/customer-schema
 */

import { z } from "zod";
import { CUSTOMER_CONSTANTS, CUSTOMER_ERROR_MESSAGES } from "@/lib/constants/customer";

/**
 * Base customer form schema (shared fields for create and edit)
 */
const baseCustomerSchema = z.object({
  name: z
    .string()
    .min(CUSTOMER_CONSTANTS.NAME.MIN_LENGTH, CUSTOMER_ERROR_MESSAGES.NAME_TOO_SHORT)
    .max(CUSTOMER_CONSTANTS.NAME.MAX_LENGTH, CUSTOMER_ERROR_MESSAGES.NAME_TOO_LONG)
    .regex(CUSTOMER_CONSTANTS.NAME.PATTERN, CUSTOMER_ERROR_MESSAGES.NAME_INVALID)
    .trim(),

  phone: z
    .string()
    .min(1, CUSTOMER_ERROR_MESSAGES.PHONE_REQUIRED)
    .regex(CUSTOMER_CONSTANTS.PHONE.PATTERN, CUSTOMER_ERROR_MESSAGES.PHONE_INVALID)
    .transform((val) => val.replace(/\D/g, "").slice(0, 10)), // Normalize to digits only

  email: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || CUSTOMER_CONSTANTS.EMAIL.PATTERN.test(val),
      {
        message: CUSTOMER_ERROR_MESSAGES.EMAIL_INVALID,
      }
    )
    .refine(
      (val) => !val || val.trim() === "" || val.length <= CUSTOMER_CONSTANTS.EMAIL.MAX_LENGTH,
      {
        message: CUSTOMER_ERROR_MESSAGES.EMAIL_TOO_LONG,
      }
    )
    .transform((val) => (val && val.trim() ? val.trim().toLowerCase() : undefined)),

  address: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || val.trim().length >= CUSTOMER_CONSTANTS.ADDRESS.MIN_LENGTH,
      {
        message: CUSTOMER_ERROR_MESSAGES.ADDRESS_TOO_SHORT,
      }
    )
    .refine(
      (val) => !val || val.trim() === "" || val.trim().length <= CUSTOMER_CONSTANTS.ADDRESS.MAX_LENGTH,
      {
        message: CUSTOMER_ERROR_MESSAGES.ADDRESS_TOO_LONG,
      }
    )
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),

  id_proof_type: z
    .enum([
      CUSTOMER_CONSTANTS.ID_PROOF_TYPES.AADHAR,
      CUSTOMER_CONSTANTS.ID_PROOF_TYPES.PASSPORT,
      CUSTOMER_CONSTANTS.ID_PROOF_TYPES.VOTER,
      CUSTOMER_CONSTANTS.ID_PROOF_TYPES.OTHERS,
    ])
    .optional()
    .or(z.literal(""))
    .transform((val) => (val && val.trim() ? val : undefined)),

  id_proof_number: z
    .string()
    .optional()
    .or(z.literal(""))
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),

  id_proof_front_url: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || z.string().url().safeParse(val).success,
      {
        message: "Invalid URL format",
      }
    )
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),

  id_proof_back_url: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || z.string().url().safeParse(val).success,
      {
        message: "Invalid URL format",
      }
    )
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),
});

/**
 * Customer form schema for create mode
 * All fields are optional except name and phone
 */
export const createCustomerFormSchema = baseCustomerSchema.refine(
  (data) => {
    // If id_proof_type is provided, id_proof_number should also be provided
    if (data.id_proof_type && !data.id_proof_number) {
      return false;
    }
    return true;
  },
  {
    message: CUSTOMER_ERROR_MESSAGES.ID_PROOF_NUMBER_REQUIRED,
    path: ["id_proof_number"],
  }
).refine(
  (data) => {
    // Validate id_proof_number length if provided
    if (data.id_proof_number) {
      return (
        data.id_proof_number.length >= CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MIN_LENGTH &&
        data.id_proof_number.length <= CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MAX_LENGTH
      );
    }
    return true;
  },
  {
    message: CUSTOMER_ERROR_MESSAGES.ID_PROOF_NUMBER_TOO_LONG,
    path: ["id_proof_number"],
  }
);

/**
 * Customer form schema for edit mode
 * Same as create, but allows partial updates for optional fields
 * Note: name and phone are still required even in edit mode
 */
export const editCustomerFormSchema = baseCustomerSchema.partial({
  email: true,
  address: true,
  id_proof_type: true,
  id_proof_number: true,
  id_proof_front_url: true,
  id_proof_back_url: true,
}).refine(
  (data) => {
    // If id_proof_type is provided, id_proof_number should also be provided
    if (data.id_proof_type && !data.id_proof_number) {
      return false;
    }
    return true;
  },
  {
    message: CUSTOMER_ERROR_MESSAGES.ID_PROOF_NUMBER_REQUIRED,
    path: ["id_proof_number"],
  }
).refine(
  (data) => {
    // Validate id_proof_number length if provided
    if (data.id_proof_number) {
      return (
        data.id_proof_number.length >= CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MIN_LENGTH &&
        data.id_proof_number.length <= CUSTOMER_CONSTANTS.ID_PROOF_NUMBER.MAX_LENGTH
      );
    }
    return true;
  },
  {
    message: CUSTOMER_ERROR_MESSAGES.ID_PROOF_NUMBER_TOO_LONG,
    path: ["id_proof_number"],
  }
);

/**
 * Type inference from schemas
 */
export type CreateCustomerFormInput = z.input<typeof createCustomerFormSchema>;
export type CreateCustomerFormOutput = z.output<typeof createCustomerFormSchema>;
export type EditCustomerFormInput = z.input<typeof editCustomerFormSchema>;
export type EditCustomerFormOutput = z.output<typeof editCustomerFormSchema>;

