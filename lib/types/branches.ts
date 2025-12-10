/**
 * TypeScript types for branch-related operations
 * 
 * @module lib/types/branches
 */

import type { Branch } from "./index";

/**
 * Form data structure for branch creation/editing
 */
export interface BranchFormData {
  name: string;
  address: string;
  phone?: string;
}

/**
 * Form errors structure for branch validation
 */
export interface BranchFormErrors {
  name?: string;
  address?: string;
  phone?: string;
}

/**
 * Props for branch form component
 */
export interface BranchFormProps {
  /** Initial data for edit mode */
  initialData?: Branch | null;
  /** Form submission handler */
  onSubmit: (data: BranchFormData) => Promise<void>;
  /** Delete handler (only for edit mode) */
  onDelete?: () => void;
  /** Form mode: create or edit */
  mode: "create" | "edit";
  /** Loading state */
  isLoading?: boolean;
  /** Delete loading state */
  isDeleting?: boolean;
  /** Callback when form is cancelled */
  onCancel?: () => void;
}

/**
 * Branch mutation result
 */
export interface BranchMutationResult {
  success: boolean;
  data?: Branch;
  error?: string;
}

/**
 * Branch form state
 */
export interface BranchFormState {
  data: BranchFormData;
  errors: BranchFormErrors;
  isDirty: boolean;
  isValid: boolean;
}

