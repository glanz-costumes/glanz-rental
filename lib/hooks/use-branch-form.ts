/**
 * Custom hook for branch form management
 * Handles form state, validation, and submission
 * 
 * @module lib/hooks/use-branch-form
 */

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback } from "react";
import { branchFormSchema, type BranchFormInput, type BranchFormOutput } from "@/lib/validations/branch-schema";
import { sanitizeBranchFormData } from "@/lib/utils/sanitize";
import type { Branch } from "@/lib/types";
import type { BranchFormData } from "@/lib/types/branches";

interface UseBranchFormOptions {
  /** Initial data for edit mode */
  initialData?: Branch | null;
  /** Form submission handler */
  onSubmit: (data: BranchFormData) => Promise<void>;
  /** Callback on successful submission */
  onSuccess?: () => void;
  /** Callback on submission error */
  onError?: (error: string) => void;
}

/**
 * Custom hook for managing branch form state and validation
 * 
 * @param options - Hook options
 * @returns Form methods and state
 * 
 * @example
 * ```typescript
 * const { register, handleSubmit, formState: { errors, isSubmitting } } = useBranchForm({
 *   initialData: branch,
 *   onSubmit: async (data) => {
 *     await updateBranch(data);
 *   },
 *   onSuccess: () => router.push("/branches"),
 * });
 * ```
 */
export function useBranchForm({
  initialData,
  onSubmit,
  onSuccess,
  onError,
}: UseBranchFormOptions) {
  const form = useForm<BranchFormInput>({
    resolver: zodResolver(branchFormSchema),
    defaultValues: {
      name: initialData?.name || "",
      address: initialData?.address || "",
      phone: initialData?.phone || undefined,
    },
    mode: "onChange", // Validate on change for better UX
  });

  /**
   * Handles form submission with sanitization and error handling
   */
  const handleFormSubmit = useCallback(
    async (data: BranchFormInput) => {
      try {
        // Parse and validate with Zod to get output type
        const validatedData = branchFormSchema.parse(data);
        
        // Sanitize input data
        const sanitizedData = sanitizeBranchFormData(validatedData);
        
        // Submit form
        await onSubmit(sanitizedData);
        
        // Call success callback
        onSuccess?.();
      } catch (error) {
        // Handle error
        const errorMessage = error instanceof Error 
          ? error.message 
          : "Failed to save branch";
        
        onError?.(errorMessage);
        throw error; // Re-throw for form to handle
      }
    },
    [onSubmit, onSuccess, onError]
  );

  /**
   * Resets form to initial values
   */
  const resetForm = useCallback(() => {
    form.reset({
      name: initialData?.name || "",
      address: initialData?.address || "",
      phone: initialData?.phone || undefined,
    });
  }, [form, initialData]);

  return {
    ...form,
    handleSubmit: form.handleSubmit(handleFormSubmit),
    resetForm,
  };
}

