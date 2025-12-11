/**
 * TypeScript types for customer-related operations
 * 
 * @module lib/types/customer
 */

import type { Customer } from "./index";

/**
 * Form data structure for customer creation/editing
 */
export interface CustomerFormData {
  name: string;
  phone: string;
  email?: string;
  address?: string;
  id_proof_type?: "aadhar" | "passport" | "voter" | "others";
  id_proof_number?: string;
  id_proof_front_url?: string;
  id_proof_back_url?: string;
}

/**
 * Form errors structure for customer validation
 */
export interface CustomerFormErrors {
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  id_proof_type?: string;
  id_proof_number?: string;
  id_proof_front_url?: string;
  id_proof_back_url?: string;
}

/**
 * Props for customer form component
 */
export interface CustomerFormProps {
  /** Initial data for edit mode */
  initialData?: Customer | null;
  /** Form submission handler */
  onSubmit: (data: CustomerFormData) => Promise<void>;
  /** Form mode: create or edit */
  mode: "create" | "edit";
  /** Loading state */
  isLoading?: boolean;
  /** Callback when form is cancelled */
  onCancel?: () => void;
}

/**
 * Customer mutation result
 */
export interface CustomerMutationResult {
  success: boolean;
  data?: Customer;
  error?: string;
}

/**
 * Customer form state
 */
export interface CustomerFormState {
  data: CustomerFormData;
  errors: CustomerFormErrors;
  isDirty: boolean;
  isValid: boolean;
}

