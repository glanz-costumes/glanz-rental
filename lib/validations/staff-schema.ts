/**
 * Zod validation schema for staff forms
 * 
 * @module lib/validations/staff-schema
 */

import { z } from "zod";
import { STAFF_CONSTANTS, STAFF_ERROR_MESSAGES } from "@/lib/constants/staff";

/**
 * Base staff form schema (shared fields)
 */
const baseStaffSchema = z.object({
  email: z
    .string()
    .min(1, STAFF_ERROR_MESSAGES.EMAIL_REQUIRED)
    .max(STAFF_CONSTANTS.EMAIL.MAX_LENGTH, STAFF_ERROR_MESSAGES.EMAIL_TOO_LONG)
    .email(STAFF_ERROR_MESSAGES.EMAIL_INVALID)
    .toLowerCase()
    .trim(),

  full_name: z
    .string()
    .min(STAFF_CONSTANTS.FULL_NAME.MIN_LENGTH, STAFF_ERROR_MESSAGES.FULL_NAME_TOO_SHORT)
    .max(STAFF_CONSTANTS.FULL_NAME.MAX_LENGTH, STAFF_ERROR_MESSAGES.FULL_NAME_TOO_LONG)
    .regex(STAFF_CONSTANTS.FULL_NAME.PATTERN, STAFF_ERROR_MESSAGES.FULL_NAME_INVALID)
    .trim(),

  phone: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || STAFF_CONSTANTS.PHONE.PATTERN.test(val),
      {
        message: STAFF_ERROR_MESSAGES.PHONE_INVALID,
      }
    )
    .transform((val) => (val && val.trim() ? val.trim().replace(/\D/g, "").slice(0, 10) : undefined)),

  role: z.enum(["super_admin", "branch_admin", "staff"], {
    message: STAFF_ERROR_MESSAGES.ROLE_INVALID,
  }),

  branch_id: z
    .string()
    .uuid(STAFF_ERROR_MESSAGES.BRANCH_REQUIRED)
    .optional()
    .or(z.literal("")),

  username: z
    .string()
    .optional()
    .or(z.literal(""))
    .refine(
      (val) => !val || val.trim() === "" || (
        val.length >= STAFF_CONSTANTS.USERNAME.MIN_LENGTH &&
        val.length <= STAFF_CONSTANTS.USERNAME.MAX_LENGTH &&
        STAFF_CONSTANTS.USERNAME.PATTERN.test(val)
      ),
      {
        message: STAFF_ERROR_MESSAGES.USERNAME_INVALID,
      }
    )
    .transform((val) => (val && val.trim() ? val.trim() : undefined)),
});

/**
 * Staff form schema for create mode (includes password)
 */
export const createStaffFormSchema = baseStaffSchema.extend({
  password: z
    .string()
    .min(STAFF_CONSTANTS.PASSWORD.MIN_LENGTH, STAFF_ERROR_MESSAGES.PASSWORD_TOO_SHORT)
    .max(STAFF_CONSTANTS.PASSWORD.MAX_LENGTH, STAFF_ERROR_MESSAGES.PASSWORD_TOO_LONG),

  confirmPassword: z
    .string()
    .min(1, STAFF_ERROR_MESSAGES.CONFIRM_PASSWORD_REQUIRED),
}).refine((data) => data.password === data.confirmPassword, {
  message: STAFF_ERROR_MESSAGES.PASSWORDS_DO_NOT_MATCH,
  path: ["confirmPassword"],
}).refine((data) => {
  // Branch is required for non-super_admin roles
  if (data.role !== "super_admin" && (!data.branch_id || data.branch_id.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: STAFF_ERROR_MESSAGES.BRANCH_REQUIRED,
  path: ["branch_id"],
});

/**
 * Staff form schema for edit mode (no password)
 */
export const editStaffFormSchema = baseStaffSchema.refine((data) => {
  // Branch is required for non-super_admin roles
  if (data.role !== "super_admin" && (!data.branch_id || data.branch_id.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: STAFF_ERROR_MESSAGES.BRANCH_REQUIRED,
  path: ["branch_id"],
});

/**
 * Type inference from schemas
 */
export type CreateStaffFormInput = z.input<typeof createStaffFormSchema>;
export type CreateStaffFormOutput = z.output<typeof createStaffFormSchema>;
export type EditStaffFormInput = z.input<typeof editStaffFormSchema>;
export type EditStaffFormOutput = z.output<typeof editStaffFormSchema>;

