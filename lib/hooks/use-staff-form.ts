/**
 * Custom hook for staff form management
 * Handles form state, validation, and submission
 * 
 * @module lib/hooks/use-staff-form
 */

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useMemo } from "react";
import type React from "react";
import {
  createStaffFormSchema,
  editStaffFormSchema,
  type CreateStaffFormInput,
  type EditStaffFormInput,
} from "@/lib/validations/staff-schema";
import { sanitizeString, sanitizePhone } from "@/lib/utils/sanitize";
import { logger } from "@/lib/utils/logger";
import type { User } from "@/lib/types";
import type { StaffFormData } from "@/lib/types/staff";

interface UseStaffFormOptions {
  /** Form mode: create or edit */
  mode: "create" | "edit";
  /** Initial data for edit mode */
  initialData?: User | null;
  /** Form submission handler */
  onSubmit: (data: StaffFormData) => Promise<void>;
  /** Callback on successful submission */
  onSuccess?: () => void;
  /** Callback on submission error */
  onError?: (error: string) => void;
}

/**
 * Sanitize staff form data
 */
function sanitizeStaffFormData(data: StaffFormData): StaffFormData {
  return {
    ...data,
    email: sanitizeString(data.email, 255).toLowerCase().trim(),
    full_name: sanitizeString(data.full_name, 200),
    phone: data.phone ? sanitizePhone(data.phone) : undefined,
    username: data.username ? sanitizeString(data.username, 100) : data.email.toLowerCase().trim(),
    branch_id: data.branch_id && data.branch_id.trim() ? data.branch_id.trim() : undefined,
  };
}

/**
 * Custom hook for managing staff form state and validation
 * 
 * @param options - Hook options
 * @returns Form methods and state
 * 
 * @example
 * ```typescript
 * const { register, handleSubmit, formState: { errors, isSubmitting } } = useStaffForm({
 *   mode: "create",
 *   onSubmit: async (data) => {
 *     await createStaff(data);
 *   },
 *   onSuccess: () => router.push("/staff"),
 * });
 * ```
 */
export function useStaffForm({
  mode,
  initialData,
  onSubmit,
  onSuccess,
  onError,
}: UseStaffFormOptions) {
  // Use appropriate schema based on mode
  const schema = useMemo(
    () => mode === "create" ? createStaffFormSchema : editStaffFormSchema,
    [mode]
  );

  const form = useForm<CreateStaffFormInput | EditStaffFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "", // Email is read-only in edit mode, will be fetched separately via API
      full_name: initialData?.full_name || "",
      phone: initialData?.phone || "",
      role: initialData?.role || "staff",
      branch_id: initialData?.branch_id || "",
      username: initialData?.username || "",
      // Password fields only for create mode
      ...(mode === "create" && {
        password: "",
        confirmPassword: "",
      }),
    },
    mode: "onSubmit", // Validate on submit for better UX (no lag while typing)
    reValidateMode: "onChange", // Re-validate on change after first submit attempt (immediate feedback)
    shouldFocusError: true, // Focus first error field
  });

  /**
   * Handles form submission with sanitization and error handling
   */
  const handleFormSubmit = useCallback(
    async (data: CreateStaffFormInput | EditStaffFormInput) => {
      console.log("🚀 handleFormSubmit CALLED!", { mode, data });
      logger.debug("Form submission started", { mode, hasData: !!data });

      try {
        // React-hook-form already validated with zodResolver, so we can trust the data
        // Use safeParse to get output type without throwing (handles edge cases)
        const parseResult = schema.safeParse(data);

        if (!parseResult.success) {
          // This shouldn't happen since zodResolver validated, but log it
          logger.error("Form validation error (unexpected)", parseResult.error, {
            context: "useStaffForm",
            mode,
            dataKeys: Object.keys(data)
          });
          throw parseResult.error;
        }

        const validatedData = parseResult.data;

        // Convert to StaffFormData format
        // Username defaults to email if not provided (username is optional)
        const formData: StaffFormData = {
          email: validatedData.email,
          full_name: validatedData.full_name,
          phone: validatedData.phone,
          role: validatedData.role,
          branch_id: validatedData.branch_id || undefined,
          username: validatedData.username || validatedData.email, // Default to email if username not provided
        };

        // Include password only for create mode
        if (mode === "create" && "password" in validatedData && validatedData.password) {
          formData.password = validatedData.password as string;
          if ("confirmPassword" in validatedData) {
            formData.confirmPassword = validatedData.confirmPassword as string;
          }
        }

        // Sanitize input data
        const sanitizedData = sanitizeStaffFormData(formData);

        console.log("✅ Validation passed, calling onSubmit", { mode, sanitizedData: { ...sanitizedData, password: sanitizedData.password ? "***" : undefined } });
        logger.debug("Calling onSubmit handler", { mode, hasEmail: !!sanitizedData.email });

        // Submit form
        await onSubmit(sanitizedData);

        console.log("✅ Form submission successful", { mode });
        logger.debug("Form submission successful", { mode });

        // Call success callback
        onSuccess?.();
      } catch (error) {
        // Handle error with better logging
        const errorMessage = error instanceof Error
          ? error.message
          : "Failed to save staff member";

        console.error("❌ Form submission error:", error);
        logger.error("Staff form submission error", error, {
          context: "useStaffForm",
          mode,
          operation: "handleFormSubmit"
        });
        onError?.(errorMessage);
        throw error; // Re-throw for form to handle
      }
    },
    [schema, mode, onSubmit, onSuccess, onError]
  );

  /**
   * Resets form to initial values
   */
  const resetForm = useCallback(() => {
    form.reset({
      email: initialData ? "" : "",
      full_name: initialData?.full_name || "",
      phone: initialData?.phone || "",
      role: initialData?.role || "staff",
      branch_id: initialData?.branch_id || "",
      username: initialData?.username || "",
      ...(mode === "create" && {
        password: "",
        confirmPassword: "",
      }),
    });
  }, [form, initialData, mode]);

  // Create error handler for form submission
  const handleSubmitError = useCallback(
    (errors: any) => {
      console.log("❌ handleSubmitError CALLED - form validation failed!", { errors });
      // On validation error, focus first error field and scroll to it
      const firstError = Object.keys(errors)[0];
      if (firstError) {
        form.setFocus(firstError as any);
        // Scroll to first error field for better UX
        setTimeout(() => {
          const element = document.querySelector(`[name="${firstError}"]`) ||
            document.querySelector(`#staff-${firstError.replace(/_/g, "-")}`) ||
            document.querySelector(`[id*="${firstError}"]`);
          if (element) {
            element.scrollIntoView({ behavior: "smooth", block: "center" });
          }
        }, 100);
      }
    },
    [form]
  );

  return {
    ...form,
    handleSubmit: form.handleSubmit(handleFormSubmit, handleSubmitError),
    resetForm,
    setValue: form.setValue,
  };
}

