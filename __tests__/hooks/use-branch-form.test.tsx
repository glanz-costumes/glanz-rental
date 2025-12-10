/**
 * Tests for lib/hooks/use-branch-form.ts
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useBranchForm } from "@/lib/hooks/use-branch-form";
import type { Branch } from "@/lib/types";

describe("useBranchForm", () => {
  const mockOnSubmit = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockOnError = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should initialize with default values", () => {
    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
      })
    );

    expect(result.current.formState.isValid).toBe(false);
    expect(result.current.getValues()).toEqual({
      name: "",
      address: "",
      phone: undefined,
    });
  });

  it("should initialize with initial data", () => {
    const initialData: Branch = {
      id: "branch-1",
      name: "Test Branch",
      address: "123 Test St",
      phone: "+919876543210",
      is_main: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { result } = renderHook(() =>
      useBranchForm({
        initialData,
        onSubmit: mockOnSubmit,
      })
    );

    expect(result.current.getValues()).toEqual({
      name: "Test Branch",
      address: "123 Test St",
      phone: "+919876543210",
    });
  });

  it("should validate required fields", async () => {
    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
      })
    );

    // Trigger validation by attempting submit
    // handleSubmit from react-hook-form returns a function that can be called directly
    act(() => {
      const submitHandler = result.current.handleSubmit;
      submitHandler();
    });

    // Wait for validation to complete
    await waitFor(() => {
      expect(mockOnSubmit).not.toHaveBeenCalled();
      // Check if form has validation errors
      const hasErrors = result.current.formState.errors.name || result.current.formState.errors.address;
      expect(hasErrors).toBeDefined();
    }, { timeout: 3000 });
  });

  it("should call onSubmit with sanitized data", async () => {
    mockOnSubmit.mockResolvedValue(undefined);
    
    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
      })
    );

    // Set values and trigger validation
    act(() => {
      result.current.setValue("name", "  Test Branch  ");
      result.current.setValue("address", "123 Test St");
      result.current.setValue("phone", "+91 98765 43210");
      // Trigger validation manually
      result.current.trigger();
    });

    // Wait for form validation to complete - give it more time
    await waitFor(() => {
      expect(result.current.formState.isValid).toBe(true);
    }, { timeout: 5000 });

    // Submit form - handleSubmit is already a function from react-hook-form
    act(() => {
      result.current.handleSubmit();
    });

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalled();
      if (mockOnSubmit.mock.calls.length > 0) {
        const callArgs = mockOnSubmit.mock.calls[0][0];
        expect(callArgs).toMatchObject({
          name: "Test Branch",
          address: "123 Test St",
          phone: "+91 98765 43210", // sanitizePhone keeps spaces
        });
      }
    }, { timeout: 3000 });
  });

  it("should call onSuccess after successful submission", async () => {
    mockOnSubmit.mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
        onSuccess: mockOnSuccess,
      })
    );

    act(() => {
      result.current.setValue("name", "Test Branch");
      result.current.setValue("address", "123 Test St");
    });

    await act(async () => {
      const submitHandler = result.current.handleSubmit;
      submitHandler();
    });

    await waitFor(() => {
      expect(mockOnSuccess).toHaveBeenCalled();
    });
  });

  it("should call onError on submission failure", async () => {
    const error = new Error("Submission failed");
    mockOnSubmit.mockRejectedValue(error);

    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
        onError: mockOnError,
      })
    );

    act(() => {
      result.current.setValue("name", "Test Branch");
      result.current.setValue("address", "123 Test St");
    });

    await act(async () => {
      try {
        const submitHandler = result.current.handleSubmit;
        await submitHandler();
      } catch (e) {
        // Error is expected and should be handled by onError
      }
    });

    await waitFor(() => {
      expect(mockOnError).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it("should handle optional phone number", async () => {
    mockOnSubmit.mockResolvedValue(undefined);
    
    const { result } = renderHook(() =>
      useBranchForm({
        onSubmit: mockOnSubmit,
      })
    );

    act(() => {
      result.current.setValue("name", "Test Branch");
      result.current.setValue("address", "123 Test St");
      // Phone is optional, so don't set it
    });

    await act(async () => {
      const submitHandler = result.current.handleSubmit;
      submitHandler();
    });

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Test Branch",
          address: "123 Test St",
        })
      );
    });
  });
});

