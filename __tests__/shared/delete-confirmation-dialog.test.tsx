/**
 * Unit tests for DeleteConfirmationDialog component
 * 
 * @module __tests__/shared/delete-confirmation-dialog
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DeleteConfirmationDialog } from "@/components/shared/delete-confirmation-dialog";

describe("DeleteConfirmationDialog", () => {
  const mockOnConfirm = vi.fn();
  const mockOnCancel = vi.fn();
  const mockOnOpenChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Rendering", () => {
    it("should render dialog when open", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
        />
      );

      expect(screen.getByText("Delete Branch")).toBeInTheDocument();
      expect(screen.getByText("Are you sure?")).toBeInTheDocument();
    });

    it("should not render dialog when closed", () => {
      render(
        <DeleteConfirmationDialog
          open={false}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
        />
      );

      expect(screen.queryByText("Delete Branch")).not.toBeInTheDocument();
    });

    it("should display item name in description when provided", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description={`Are you sure you want to delete Main Branch?`}
          itemName="Main Branch"
          onConfirm={mockOnConfirm}
        />
      );

      expect(screen.getByText(/Main Branch/i)).toBeInTheDocument();
    });

    it("should use custom labels when provided", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          confirmLabel="Yes, Delete"
          cancelLabel="No, Keep"
        />
      );

      expect(screen.getByText("Yes, Delete")).toBeInTheDocument();
      expect(screen.getByText("No, Keep")).toBeInTheDocument();
    });

    it("should show warning variant label", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Cannot Delete"
          description="This item cannot be deleted"
          onConfirm={mockOnConfirm}
          variant="warning"
        />
      );

      // Check for heading (title) specifically
      const heading = screen.getByRole("heading", { name: "Cannot Delete" });
      expect(heading).toBeInTheDocument();
      // Check for button with "Cannot Delete" text
      const buttons = screen.getAllByText("Cannot Delete");
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe("User Interactions", () => {
    it("should call onConfirm when confirm button is clicked", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
        />
      );

      const confirmButton = screen.getByRole("button", { name: /delete/i });
      fireEvent.click(confirmButton);

      expect(mockOnConfirm).toHaveBeenCalledTimes(1);
    });

    it("should call onCancel and onOpenChange when cancel button is clicked", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          onCancel={mockOnCancel}
        />
      );

      const cancelButton = screen.getByRole("button", { name: /cancel/i });
      fireEvent.click(cancelButton);

      expect(mockOnCancel).toHaveBeenCalledTimes(1);
      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });

    it("should call onOpenChange when cancel button is clicked without onCancel", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
        />
      );

      const cancelButton = screen.getByRole("button", { name: /cancel/i });
      fireEvent.click(cancelButton);

      expect(mockOnOpenChange).toHaveBeenCalledWith(false);
    });

    it("should not call onConfirm when disabled", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          disabled={true}
        />
      );

      const confirmButton = screen.getByRole("button", { name: /delete/i });
      fireEvent.click(confirmButton);

      expect(mockOnConfirm).not.toHaveBeenCalled();
    });

    it("should not call onConfirm when isDeleting", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          isDeleting={true}
        />
      );

      // When isDeleting, button shows "Loading..." text
      const confirmButton = screen.getByRole("button", { name: /loading/i });
      fireEvent.click(confirmButton);

      expect(mockOnConfirm).not.toHaveBeenCalled();
    });
  });

  describe("Loading States", () => {
    it("should disable buttons when isDeleting", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          isDeleting={true}
        />
      );

      // When isDeleting, confirm button shows "Loading..." text
      const confirmButton = screen.getByRole("button", { name: /loading/i });
      const cancelButton = screen.getByRole("button", { name: /cancel/i });

      expect(confirmButton).toBeDisabled();
      expect(cancelButton).toBeDisabled();
    });

    it("should show loading state on confirm button when isDeleting", () => {
      render(
        <DeleteConfirmationDialog
          open={true}
          onOpenChange={mockOnOpenChange}
          title="Delete Branch"
          description="Are you sure?"
          onConfirm={mockOnConfirm}
          isDeleting={true}
        />
      );

      // Loading state should show "Loading..." text
      expect(screen.getByText(/loading/i)).toBeInTheDocument();
    });
  });
});

