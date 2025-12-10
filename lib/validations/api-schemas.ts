/**
 * API Request Validation Schemas
 * Zod schemas for validating API request bodies
 * 
 * @module lib/validations/api-schemas
 */

import { z } from "zod";

/**
 * Staff creation request schema
 */
export const createStaffSchema = z.object({
  email: z.string().email("Invalid email format").min(1, "Email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  full_name: z.string().min(1, "Full name is required").max(200),
  phone: z.string().optional().or(z.literal("")),
  role: z.enum(["super_admin", "branch_admin", "staff"]).default("staff"),
  branch_id: z.string().uuid("Invalid branch ID format").optional().or(z.literal("")),
  username: z.string().optional(),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;

/**
 * Staff deletion request schema
 */
export const deleteStaffSchema = z.object({
  staffId: z.string().uuid("Invalid staff ID format"),
});

export type DeleteStaffInput = z.infer<typeof deleteStaffSchema>;

/**
 * Staff email request schema (for route params)
 */
export const staffEmailParamsSchema = z.object({
  id: z.string().uuid("Invalid staff ID format"),
});

export type StaffEmailParams = z.infer<typeof staffEmailParamsSchema>;

/**
 * Validate request body against schema
 */
export function validateRequest<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: string; details?: z.ZodError } {
  try {
    const validated = schema.parse(data);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const zodError = error as z.ZodError;
      // Zod v4 uses 'issues' property
      const firstError = zodError.issues[0];
      return {
        success: false,
        error: firstError?.message || "Validation failed",
        details: zodError,
      };
    }
    return {
      success: false,
      error: "Invalid request data",
    };
  }
}

