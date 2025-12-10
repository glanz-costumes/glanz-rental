/**
 * Zod validation schema for branch forms
 * 
 * @module lib/validations/branch-schema
 */

import { z } from "zod";
import { BRANCH_CONSTANTS, BRANCH_ERROR_MESSAGES } from "@/lib/constants/branches";

/**
 * Branch form validation schema
 * 
 * Validates:
 * - name: Required, 1-100 characters, safe characters only
 * - address: Required, 1-500 characters
 * - phone: Optional, valid phone format
 */
export const branchFormSchema = z.object({
  name: z
    .string()
    .min(BRANCH_CONSTANTS.NAME.MIN_LENGTH, BRANCH_ERROR_MESSAGES.NAME_TOO_SHORT)
    .max(BRANCH_CONSTANTS.NAME.MAX_LENGTH, BRANCH_ERROR_MESSAGES.NAME_TOO_LONG)
    .regex(BRANCH_CONSTANTS.NAME.PATTERN, BRANCH_ERROR_MESSAGES.NAME_INVALID)
    .trim(),
  
  address: z
    .string()
    .min(BRANCH_CONSTANTS.ADDRESS.MIN_LENGTH, BRANCH_ERROR_MESSAGES.ADDRESS_TOO_SHORT)
    .max(BRANCH_CONSTANTS.ADDRESS.MAX_LENGTH, BRANCH_ERROR_MESSAGES.ADDRESS_TOO_LONG)
    .trim(),
  
  phone: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || BRANCH_CONSTANTS.PHONE.PATTERN.test(val),
      {
        message: BRANCH_ERROR_MESSAGES.PHONE_INVALID,
      }
    )
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),
});

/**
 * Type inference from schema
 */
export type BranchFormInput = z.input<typeof branchFormSchema>;
export type BranchFormOutput = z.output<typeof branchFormSchema>;

