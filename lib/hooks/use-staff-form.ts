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
      email: initialData ? "" : "", // Email is read-only in edit, will be fetched separately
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
    mode: "onChange", // Validate on change for better UX
  });

  /**
   * Handles form submission with sanitization and error handling
   */
  const handleFormSubmit = useCallback(
    async (data: CreateStaffFormInput | EditStaffFormInput) => {
      try {
        // Parse and validate with Zod to get output type
        const validatedData = schema.parse(data);
        
        // Convert to StaffFormData format
        const formData: StaffFormData = {
          email: validatedData.email,
          full_name: validatedData.full_name,
          phone: validatedData.phone,
          role: validatedData.role,
          branch_id: validatedData.branch_id || undefined,
          username: validatedData.username || validatedData.email,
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
        
        // Submit form
        await onSubmit(sanitizedData);
        
        // Call success callback
        onSuccess?.();
      } catch (error) {
        // Handle error
        const errorMessage = error instanceof Error 
          ? error.message 
          : "Failed to save staff member";
        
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

  // Create a custom handleSubmit that works around isValid calculation issues in tests
  // react-hook-form's handleSubmit checks isValid internally, which might not be calculated
  // We create a wrapper that uses trigger() result instead
  const customHandleSubmit = useCallback(
    (e?: React.BaseSyntheticEvent) => {
      // Prevent default form submission
      if (e) {
        e.preventDefault?.();
      }

      // Get form values and validate
      const formValues = form.getValues();
      
      // Use trigger() to validate - this returns a promise
      form.trigger().then((isValid) => {
        if (isValid) {
          // If validation passes, call handleFormSubmit directly
          // This bypasses the isValid check in react-hook-form's handleSubmit
          handleFormSubmit(formValues);
        }
        // If validation fails, react-hook-form will handle errors via formState
      }).catch(() => {
        // Validation errors are in formState.errors
      });
    },
    [form, handleFormSubmit]
  );

  return {
    ...form,
    handleSubmit: customHandleSubmit,
    resetForm,
    setValue: form.setValue,
  };
}

