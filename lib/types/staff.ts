/**
 * TypeScript types for staff-related operations
 * 
 * @module lib/types/staff
 */

import type { User, UserRole } from "./index";

/**
 * Form data structure for staff creation/editing
 */
export interface StaffFormData {
  email: string;
  password?: string; // Only required for create mode
  confirmPassword?: string; // Only required for create mode
  full_name: string;
  phone?: string;
  role: UserRole;
  branch_id?: string; // Required for non-super_admin roles
  username?: string; // Optional, defaults to email
}

/**
 * Form errors structure for staff validation
 */
export interface StaffFormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  full_name?: string;
  phone?: string;
  role?: string;
  branch_id?: string;
}

/**
 * Props for staff form component
 */
export interface StaffFormProps {
  /** Initial data for edit mode */
  initialData?: User | null;
  /** Form submission handler */
  onSubmit: (data: StaffFormData) => Promise<void>;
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
  /** Available branches for selection */
  availableBranches?: Array<{ id: string; name: string }>;
  /** Current user (for permission checks) */
  currentUser?: User | null;
}

/**
 * Staff mutation result
 */
export interface StaffMutationResult {
  success: boolean;
  data?: User;
  error?: string;
}

/**
 * Staff form state
 */
export interface StaffFormState {
  data: StaffFormData;
  errors: StaffFormErrors;
  isDirty: boolean;
  isValid: boolean;
}

/**
 * Staff card props
 */
export interface StaffCardProps {
  /** Staff member data */
  member: User;
  /** Whether current user can edit this staff member */
  canEdit: boolean;
  /** Whether current user can delete this staff member */
  canDelete: boolean;
  /** Whether current user can toggle active status */
  canToggleActive?: boolean;
  /** Edit handler */
  onEdit: (member: User) => void;
  /** Delete handler */
  onDelete: (member: User) => void;
  /** Toggle active/inactive handler */
  onToggleActive?: (member: User) => void;
  /** Whether delete operation is in progress */
  isDeleting?: boolean;
  /** Whether toggle active operation is in progress */
  isTogglingActive?: boolean;
}

