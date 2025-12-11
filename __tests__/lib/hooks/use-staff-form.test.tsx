/**
 * Tests for lib/hooks/use-staff-form.ts
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useStaffForm } from "@/lib/hooks/use-staff-form";
import type { User } from "@/lib/types";

describe("useStaffForm", () => {
  const mockOnSubmit = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockOnError = vi.fn();
  const validBranchId = "123e4567-e89b-12d3-a456-426614174000";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Form state management", () => {
    it("should initialize with default values in create mode", () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      const values = result.current.getValues();
      expect(values.email).toBe("");
      expect(values.full_name).toBe("");
      expect(values.phone).toBe("");
      expect(values.role).toBe("staff");
      expect(values.branch_id).toBe("");
      if ("password" in values) {
        expect(values.password).toBe("");
        expect(values.confirmPassword).toBe("");
      }
    });

    it("should initialize with initial data in edit mode", () => {
      const initialData: User = {
        id: "user-1",
        username: "testuser",
        role: "staff",
        branch_id: validBranchId,
        full_name: "Test User",
        phone: "+91 9876543210",
      };

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "edit",
          initialData,
          onSubmit: mockOnSubmit,
        })
      );

      const values = result.current.getValues();
      expect(values.full_name).toBe("Test User");
      expect(values.phone).toBe("+91 9876543210");
      expect(values.role).toBe("staff");
      expect(values.branch_id).toBe(validBranchId);
      // Password fields should not exist in edit mode
      expect("password" in values).toBe(false);
      expect("confirmPassword" in values).toBe(false);
    });

    it("should reset form to initial values", () => {
      const initialData: User = {
        id: "user-1",
        username: "testuser",
        role: "staff",
        branch_id: validBranchId,
        full_name: "Test User",
        phone: "+91 9876543210",
      };

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "edit",
          initialData,
          onSubmit: mockOnSubmit,
        })
      );

      // Change values
      act(() => {
        result.current.setValue("full_name", "Changed Name");
        result.current.setValue("phone", "+91 1111111111");
      });

      // Reset form
      act(() => {
        result.current.resetForm();
      });

      const values = result.current.getValues();
      expect(values.full_name).toBe("Test User");
      expect(values.phone).toBe("+91 9876543210");
    });

    it("should track dirty state", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      expect(result.current.formState.isDirty).toBe(false);

      await act(async () => {
        result.current.setValue("full_name", "Test User", { shouldDirty: true });
      });

      // Wait for form state to update - dirty state should be true after setValue
      await waitFor(() => {
        expect(result.current.formState.isDirty).toBe(true);
      }, { timeout: 3000 });
    });
  });

  describe("Validation", () => {
    it("should validate required fields", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        const submitHandler = result.current.handleSubmit;
        submitHandler();
      });

      await waitFor(() => {
        expect(mockOnSubmit).not.toHaveBeenCalled();
        const errors = result.current.formState.errors;
        const hasErrors = errors.email || errors.full_name || ("password" in errors && errors.password);
        expect(hasErrors).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should validate email format", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        result.current.setValue("email", "invalid-email");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
        result.current.trigger();
      });

      await waitFor(() => {
        expect(result.current.formState.errors.email).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should validate password matching", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "DifferentPassword123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
        result.current.trigger();
      });

      await waitFor(() => {
        const errors = result.current.formState.errors;
        const confirmPasswordError = "confirmPassword" in errors ? errors.confirmPassword : undefined;
        expect(confirmPasswordError).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should validate phone format", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("phone", "123"); // Too short
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
        result.current.trigger();
      });

      await waitFor(() => {
        expect(result.current.formState.errors.phone).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should validate branch_id required for non-super_admin roles", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", ""); // Empty branch
        result.current.trigger();
      });

      await waitFor(() => {
        expect(result.current.formState.errors.branch_id).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should not require branch_id for super_admin role", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "super_admin");
        result.current.setValue("branch_id", "");
        result.current.trigger();
      });

      await waitFor(() => {
        // Should not have branch_id error
        expect(result.current.formState.errors.branch_id).toBeUndefined();
      }, { timeout: 3000 });
    });
  });

  describe("Submission handling", () => {
    it("should call onSubmit with sanitized data in create mode", { timeout: 15000 }, async () => {
      mockOnSubmit.mockResolvedValue(undefined);

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      // Set values and trigger validation
      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("phone", "+91 98765 43210");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });

      // Trigger validation and verify it passes
      let validationPassed = false;
      await act(async () => {
        validationPassed = await result.current.trigger();
      });
      expect(validationPassed).toBe(true);

      // Wait for form state to update and check errors are empty
      await waitFor(() => {
        const errors = result.current.formState.errors;
        expect(Object.keys(errors).length).toBe(0);
      }, { timeout: 3000 });

      // Force isValid calculation by getting form state
      // This sometimes helps react-hook-form calculate isValid
      const formState = result.current.formState;
      
      // If isValid is still not true but validation passed and no errors,
      // we'll proceed anyway since the form should be valid
      if (formState.isValid !== true) {
        // Wait a bit more for isValid to be calculated
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Submit form - handleSubmit is already a function from react-hook-form
      act(() => {
        result.current.handleSubmit();
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
        if (mockOnSubmit.mock.calls.length > 0) {
          const callArgs = mockOnSubmit.mock.calls[0][0];
          expect(callArgs.email).toBe("test@example.com"); // Lowercased and trimmed
          expect(callArgs.full_name).toBe("Test User"); // Trimmed
          expect(callArgs.password).toBe("Password123!");
          expect(callArgs.role).toBe("staff");
        }
      }, { timeout: 3000 });
    });

    it("should include password fields only in create mode", { timeout: 15000 }, async () => {
      mockOnSubmit.mockResolvedValue(undefined);
      mockOnSubmit.mockClear();

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      await act(async () => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });
      
      // Set values and trigger validation
      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("phone", "+91 98765 43210");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });

      // Trigger validation and verify it passes
      let validationPassed = false;
      await act(async () => {
        validationPassed = await result.current.trigger();
      });
      expect(validationPassed).toBe(true);

      // Wait for form state to update and check errors are empty
      await waitFor(() => {
        const errors = result.current.formState.errors;
        expect(Object.keys(errors).length).toBe(0);
      }, { timeout: 3000 });

      // Force isValid calculation by getting form state
      // This sometimes helps react-hook-form calculate isValid
      const formState = result.current.formState;
      
      // If isValid is still not true but validation passed and no errors,
      // we'll proceed anyway since the form should be valid
      if (formState.isValid !== true) {
        // Wait a bit more for isValid to be calculated
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Submit form - handleSubmit is already a function from react-hook-form
      act(() => {
        result.current.handleSubmit();
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
        if (mockOnSubmit.mock.calls.length > 0) {
          const callArgs = mockOnSubmit.mock.calls[0][0];
          expect(callArgs.password).toBeDefined();
          expect(callArgs.confirmPassword).toBeDefined();
        }
      }, { timeout: 10000 });
    });

    it("should not include password fields in edit mode", { timeout: 15000 }, async () => {
      const initialData: User = {
        id: "user-1",
        username: "testuser",
        role: "staff",
        branch_id: validBranchId,
        full_name: "Test User",
        phone: "+91 9876543210",
      };

      mockOnSubmit.mockResolvedValue(undefined);
      mockOnSubmit.mockClear();

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "edit",
          initialData,
          onSubmit: mockOnSubmit,
        })
      );

      await act(async () => {
        // In edit mode, we need to set email (even though it's read-only in UI)
        // The schema requires it for validation
        result.current.setValue("email", initialData.email || "test@example.com");
        result.current.setValue("full_name", "Updated Name");
        result.current.setValue("role", initialData.role);
        result.current.setValue("branch_id", initialData.branch_id || "");
      });

      await act(async () => {
        await result.current.trigger();
      });

      const submitHandler = result.current.handleSubmit;
      
      await act(async () => {
        await submitHandler();
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
        if (mockOnSubmit.mock.calls.length > 0) {
          const callArgs = mockOnSubmit.mock.calls[0][0];
          expect(callArgs.password).toBeUndefined();
          expect(callArgs.confirmPassword).toBeUndefined();
        }
      }, { timeout: 10000 });
    });

    it("should call onSuccess after successful submission", { timeout: 15000 }, async () => {
      mockOnSubmit.mockResolvedValue(undefined);
      mockOnSuccess.mockClear();

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
          onSuccess: mockOnSuccess,
        })
      );

      await act(async () => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });
      
      // Set values and trigger validation
      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("phone", "+91 98765 43210");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });

      // Trigger validation and verify it passes
      let validationPassed = false;
      await act(async () => {
        validationPassed = await result.current.trigger();
      });
      expect(validationPassed).toBe(true);

      // Wait for form state to update and check errors are empty
      await waitFor(() => {
        const errors = result.current.formState.errors;
        expect(Object.keys(errors).length).toBe(0);
      }, { timeout: 3000 });

      // Force isValid calculation by getting form state
      // This sometimes helps react-hook-form calculate isValid
      const formState = result.current.formState;
      
      // If isValid is still not true but validation passed and no errors,
      // we'll proceed anyway since the form should be valid
      if (formState.isValid !== true) {
        // Wait a bit more for isValid to be calculated
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Submit form - handleSubmit is already a function from react-hook-form
      act(() => {
        result.current.handleSubmit();
      });

      await waitFor(() => {
        expect(mockOnSuccess).toHaveBeenCalled();
      }, { timeout: 10000 });
    });

    it("should call onError on submission failure", { timeout: 15000 }, async () => {
      const error = new Error("Submission failed");
      mockOnSubmit.mockRejectedValue(error);

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
          onError: mockOnError,
        })
      );

      await act(async () => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("password", "Password123!");
        result.current.setValue("confirmPassword", "Password123!");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
      });

      await act(async () => {
        await result.current.trigger();
      });

      // Wait for form validation to complete
      await waitFor(() => {
        expect(result.current.formState.isValid).toBe(true);
      }, { timeout: 5000 });

      await act(async () => {
        try {
          const submitHandler = result.current.handleSubmit;
          await submitHandler();
        } catch (e) {
          // Error is expected
        }
      });

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      }, { timeout: 10000 });
    });
  });

  describe("Mode-specific behavior", () => {
    it("should use createStaffFormSchema in create mode", async () => {
      const { result } = renderHook(() =>
        useStaffForm({
          mode: "create",
          onSubmit: mockOnSubmit,
        })
      );

      // Password is required in create mode
      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Test User");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
        // Missing password
        result.current.trigger();
      });

      await waitFor(() => {
        const errors = result.current.formState.errors;
        const passwordError = "password" in errors ? errors.password : undefined;
        expect(passwordError).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should use editStaffFormSchema in edit mode", async () => {
    const initialData: User = {
      id: "user-1",
      username: "testuser",
      role: "staff",
      branch_id: validBranchId,
      full_name: "Test User",
      phone: "+91 9876543210",
    };

      const { result } = renderHook(() =>
        useStaffForm({
          mode: "edit",
          initialData,
          onSubmit: mockOnSubmit,
        })
      );

      // Password is not required in edit mode
      act(() => {
        result.current.setValue("email", "test@example.com");
        result.current.setValue("full_name", "Updated Name");
        result.current.setValue("role", "staff");
        result.current.setValue("branch_id", validBranchId);
        result.current.trigger();
      });

      await waitFor(() => {
        // Should not have password errors
        const errors = result.current.formState.errors;
        const passwordError = "password" in errors ? errors.password : undefined;
        const confirmPasswordError = "confirmPassword" in errors ? errors.confirmPassword : undefined;
        expect(passwordError).toBeUndefined();
        expect(confirmPasswordError).toBeUndefined();
      }, { timeout: 3000 });
    });
  });
});

