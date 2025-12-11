/**
 * Custom hook for customer form management
 * Handles form state, validation, and submission
 * 
 * @module lib/hooks/use-customer-form
 */

import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useMemo } from "react";
import { 
  createCustomerFormSchema, 
  editCustomerFormSchema,
  type CreateCustomerFormInput,
  type EditCustomerFormInput,
} from "@/lib/validations/customer-schema";
import { sanitizeString, sanitizeAddress } from "@/lib/utils/sanitize";
import { normalizePhone } from "@/lib/utils/customer";
import { logger } from "@/lib/utils/logger";
import type { Customer } from "@/lib/types";
import type { CustomerFormData } from "@/lib/types/customer";

interface UseCustomerFormOptions {
  /** Form mode: create or edit */
  mode: "create" | "edit";
  /** Initial data for edit mode */
  initialData?: Customer | null;
  /** Form submission handler */
  onSubmit: (data: CustomerFormData) => Promise<void>;
  /** Callback on successful submission */
  onSuccess?: () => void;
  /** Callback on submission error */
  onError?: (error: string) => void;
}

/**
 * Sanitize customer form data
 */
function sanitizeCustomerFormData(data: CustomerFormData): CustomerFormData {
  return {
    ...data,
    name: sanitizeString(data.name, 200),
    phone: normalizePhone(data.phone),
    email: data.email ? sanitizeString(data.email, 255).toLowerCase().trim() : undefined,
    address: data.address ? sanitizeAddress(data.address) : undefined,
    id_proof_number: data.id_proof_number ? sanitizeString(data.id_proof_number, 50) : undefined,
  };
}

/**
 * Custom hook for managing customer form state and validation
 * 
 * @param options - Hook options
 * @returns Form methods and state
 * 
 * @example
 * ```typescript
 * const { register, handleSubmit, formState: { errors, isSubmitting } } = useCustomerForm({
 *   mode: "create",
 *   onSubmit: async (data) => {
 *     await createCustomer(data);
 *   },
 *   onSuccess: () => router.push("/customers"),
 * });
 * ```
 */
export function useCustomerForm({
  mode,
  initialData,
  onSubmit,
  onSuccess,
  onError,
}: UseCustomerFormOptions) {
  // Use appropriate schema based on mode
  const schema = useMemo(
    () => mode === "create" ? createCustomerFormSchema : editCustomerFormSchema,
    [mode]
  );

  const form = useForm<CreateCustomerFormInput | EditCustomerFormInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: initialData?.name || "",
      phone: initialData?.phone || "",
      email: initialData?.email || "",
      address: initialData?.address || "",
      id_proof_type: initialData?.id_proof_type || "",
      id_proof_number: initialData?.id_proof_number || "",
      id_proof_front_url: initialData?.id_proof_front_url || "",
      id_proof_back_url: initialData?.id_proof_back_url || "",
    },
    mode: "onSubmit", // Validate on submit for better UX (no lag while typing)
    reValidateMode: "onChange", // Re-validate on change after first submit attempt (immediate feedback)
    shouldFocusError: true, // Focus first error field
  });

  /**
   * Handles form submission with sanitization and error handling
   */
  const handleFormSubmit = useCallback(
    async (data: CreateCustomerFormInput | EditCustomerFormInput) => {
      logger.debug("Customer form submission started", { mode, hasData: !!data });
      
      try {
        // React-hook-form already validated with zodResolver, so we can trust the data
        // Use safeParse to get output type without throwing (handles edge cases)
        const parseResult = schema.safeParse(data);
        
        if (!parseResult.success) {
          // This shouldn't happen since zodResolver validated, but log it
          logger.error("Customer form validation error (unexpected)", parseResult.error, { 
            context: "useCustomerForm", 
            mode,
            dataKeys: Object.keys(data)
          });
          throw parseResult.error;
        }
        
        const validatedData = parseResult.data;
        
        // Convert to CustomerFormData format
        const formData: CustomerFormData = {
          name: validatedData.name,
          phone: validatedData.phone,
          email: validatedData.email ?? undefined,
          address: validatedData.address ?? undefined,
          id_proof_type: validatedData.id_proof_type ?? undefined,
          id_proof_number: validatedData.id_proof_number ?? undefined,
          id_proof_front_url: validatedData.id_proof_front_url ?? undefined,
          id_proof_back_url: validatedData.id_proof_back_url ?? undefined,
        };
        
        // Sanitize input data
        const sanitizedData = sanitizeCustomerFormData(formData);
        
        logger.debug("Calling onSubmit handler", { mode, hasName: !!sanitizedData.name });
        
        // Submit form
        await onSubmit(sanitizedData);
        
        logger.debug("Customer form submission successful", { mode });
        
        // Call success callback
        onSuccess?.();
      } catch (error) {
        // Handle error with better logging
        const errorMessage = error instanceof Error 
          ? error.message 
          : "Failed to save customer";
        
        logger.error("Customer form submission error", error, { 
          context: "useCustomerForm", 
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
      name: initialData?.name || "",
      phone: initialData?.phone || "",
      email: initialData?.email || "",
      address: initialData?.address || "",
      id_proof_type: initialData?.id_proof_type || "",
      id_proof_number: initialData?.id_proof_number || "",
      id_proof_front_url: initialData?.id_proof_front_url || "",
      id_proof_back_url: initialData?.id_proof_back_url || "",
    });
  }, [form, initialData]);

  // Create error handler for form submission
  const handleSubmitError = useCallback(
    (errors: FieldErrors<CreateCustomerFormInput | EditCustomerFormInput>) => {
      logger.debug("Customer form validation errors", { errors });
      // On validation error, focus first error field and scroll to it
      const firstError = Object.keys(errors)[0] as keyof (CreateCustomerFormInput | EditCustomerFormInput);
      if (firstError) {
        form.setFocus(firstError);
        // Scroll to first error field for better UX
        setTimeout(() => {
          const element = document.querySelector(`[name="${firstError}"]`) || 
                         document.querySelector(`#customer-${firstError.replace(/_/g, "-")}`) ||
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

