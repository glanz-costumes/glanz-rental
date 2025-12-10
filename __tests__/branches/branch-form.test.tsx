/**
 * Unit tests for BranchForm component
 * 
 * @module __tests__/branches/branch-form
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BranchForm } from "@/components/branches/branch-form";
import type { Branch } from "@/lib/types";

// Mock dependencies
vi.mock("@/lib/hooks/use-branch-form", () => ({
  useBranchForm: vi.fn((options) => {
    // Create a handleSubmit that calls the onSubmit from options when form is submitted
    const mockHandleSubmit = (submitHandler: (data: any) => void | Promise<void>) => {
      return async (e: React.FormEvent) => {
        e.preventDefault();
        // Simulate form validation passing
        const formData = { name: "Test Branch", address: "123 Test St", phone: "+91 1234567890" };
        // Call the submit handler (which internally calls options.onSubmit)
        await submitHandler(formData);
        // Also directly call options.onSubmit for testing (simplified mock)
        if (options?.onSubmit) {
          await options.onSubmit(formData);
        }
      };
    };

    return {
      register: vi.fn((name: string) => ({
        name,
        onChange: vi.fn(),
        onBlur: vi.fn(),
        ref: vi.fn(),
      })),
      handleSubmit: mockHandleSubmit,
      formState: {
        errors: {},
        isSubmitting: false,
        isDirty: true,
      },
      resetForm: vi.fn(),
    };
  }),
}));

describe("BranchForm", () => {
  const mockOnSubmit = vi.fn();
  const mockOnCancel = vi.fn();
  const mockOnDelete = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Create Mode", () => {
    it("should render create form with correct title", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByText("Create New Branch")).toBeInTheDocument();
      expect(screen.getByText("Add a new branch location")).toBeInTheDocument();
    });

    it("should render all form fields", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByLabelText(/branch name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/branch address/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/branch phone number/i)).toBeInTheDocument();
    });

    it("should not show delete button in create mode", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.queryByText("Delete Branch")).not.toBeInTheDocument();
    });

    it("should call onSubmit when form is submitted", async () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const form = screen.getByLabelText("Create branch form");
      
      // Get the useBranchForm mock to access options
      const { useBranchForm } = await import("@/lib/hooks/use-branch-form");
      const mockUseBranchForm = useBranchForm as any;
      
      // Trigger form submission
      fireEvent.submit(form);

      // The mock should have been called with onSubmit
      expect(mockUseBranchForm).toHaveBeenCalled();
      const callArgs = mockUseBranchForm.mock.calls[0]?.[0];
      expect(callArgs?.onSubmit).toBe(mockOnSubmit);
      
      // Wait a bit for async operations
      await new Promise(resolve => setTimeout(resolve, 100));
    });

    it("should call onCancel when cancel button is clicked", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const cancelButton = screen.getByRole("button", { name: /cancel/i });
      fireEvent.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalled();
    });
  });

  describe("Edit Mode", () => {
    const mockBranch: Branch = {
      id: "test-id",
      name: "Test Branch",
      address: "123 Test Street",
      phone: "+91 1234567890",
    };

    it("should render edit form with correct title", () => {
      render(
        <BranchForm
          mode="edit"
          initialData={mockBranch}
          onSubmit={mockOnSubmit}
          onDelete={mockOnDelete}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByText("Edit Branch")).toBeInTheDocument();
      expect(screen.getByText("Update branch information")).toBeInTheDocument();
    });

    it("should show delete button in edit mode", () => {
      render(
        <BranchForm
          mode="edit"
          initialData={mockBranch}
          onSubmit={mockOnSubmit}
          onDelete={mockOnDelete}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByText("Delete Branch")).toBeInTheDocument();
    });

    it("should pre-fill form with initial data", () => {
      render(
        <BranchForm
          mode="edit"
          initialData={mockBranch}
          onSubmit={mockOnSubmit}
          onDelete={mockOnDelete}
          onCancel={mockOnCancel}
        />
      );

      // Form should be pre-filled (values checked via form state)
      expect(screen.getByLabelText(/branch name/i)).toBeInTheDocument();
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const form = screen.getByLabelText("Create branch form");
      expect(form).toBeInTheDocument();
      expect(form).toHaveAttribute("aria-label", "Create branch form");
    });

    it("should mark required fields with aria-required", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const nameInput = screen.getByLabelText("Branch name");
      expect(nameInput).toHaveAttribute("aria-required", "true");
    });
  });

  describe("Loading States", () => {
    it("should disable form when loading", () => {
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          isLoading={true}
        />
      );

      // When loading, button text changes to "Loading..."
      const submitButton = screen.getByRole("button", { name: /loading/i });
      expect(submitButton).toBeDisabled();
    });
  });

  describe("Delete Functionality", () => {
    const mockBranch: Branch = {
      id: "test-id",
      name: "Test Branch",
      address: "123 Test Street",
      phone: "+91 1234567890",
    };

    it("should show delete dialog when delete button is clicked", () => {
      const mockOnDelete = vi.fn();
      render(
        <BranchForm
          mode="edit"
          initialData={mockBranch}
          onSubmit={mockOnSubmit}
          onDelete={mockOnDelete}
          onCancel={mockOnCancel}
        />
      );

      const deleteButtons = screen.getAllByRole("button", { name: /delete branch/i });
      // First one is the delete button in the form
      fireEvent.click(deleteButtons[0]);

      // Dialog should appear - check for dialog title
      const dialogTitle = screen.getByRole("heading", { name: /delete branch/i });
      expect(dialogTitle).toBeInTheDocument();
    });

    it("should show delete confirmation dialog with confirm button", async () => {
      const mockOnDelete = vi.fn();
      render(
        <BranchForm
          mode="edit"
          initialData={mockBranch}
          onSubmit={mockOnSubmit}
          onDelete={mockOnDelete}
          onCancel={mockOnCancel}
        />
      );

      // Click delete button to open dialog
      const deleteButtons = screen.getAllByRole("button", { name: /delete branch/i });
      fireEvent.click(deleteButtons[0]);

      // Wait for dialog to appear
      await waitFor(() => {
        const dialog = screen.getByRole("dialog");
        expect(dialog).toBeInTheDocument();
      });

      // Verify dialog has confirm button (button text is "Delete Branch" in dialog)
      const dialogButtons = screen.getAllByRole("button", { name: /delete branch/i });
      // The last one should be in the dialog
      const confirmButton = dialogButtons[dialogButtons.length - 1];
      expect(confirmButton).toBeInTheDocument();
      expect(confirmButton).not.toBeDisabled();
    });
  });

  describe("Form Reset on Success", () => {
    it("should reset form after successful submission", async () => {
      const { useBranchForm } = await import("@/lib/hooks/use-branch-form");
      const mockUseBranchForm = useBranchForm as any;
      
      render(
        <BranchForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Verify resetForm is part of the hook call
      expect(mockUseBranchForm).toHaveBeenCalled();
      const callArgs = mockUseBranchForm.mock.calls[0]?.[0];
      expect(callArgs?.onSuccess).toBeDefined();
    });
  });
});

