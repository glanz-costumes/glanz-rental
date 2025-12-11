/**
 * Unit tests for StaffCard component
 * 
 * @module __tests__/components/staff/staff-card
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { StaffCard } from "@/components/staff/staff-card";
import type { User } from "@/lib/types";

// Mock Next.js Link
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// Mock utility functions
vi.mock("@/lib/utils/staff", () => ({
  getRoleBadgeColor: vi.fn((role) => {
    if (role === "super_admin") return "bg-purple-500";
    if (role === "branch_admin") return "bg-blue-500";
    return "bg-gray-500";
  }),
  getRoleLabel: vi.fn((role) => {
    if (role === "super_admin") return "Super Admin";
    if (role === "branch_admin") return "Branch Admin";
    return "Staff";
  }),
  getRoleIcon: vi.fn(() => () => <div data-testid="role-icon">Icon</div>),
  getRoleAccentColor: vi.fn((role) => {
    if (role === "super_admin") return "bg-purple-gradient";
    if (role === "branch_admin") return "bg-blue-gradient";
    return "bg-gray-gradient";
  }),
  getRoleAvatarBg: vi.fn((role) => {
    if (role === "super_admin") return "bg-purple-100";
    if (role === "branch_admin") return "bg-blue-100";
    return "bg-gray-100";
  }),
  getRoleIconColor: vi.fn((role) => {
    if (role === "super_admin") return "text-purple-600";
    if (role === "branch_admin") return "text-blue-600";
    return "text-gray-600";
  }),
}));

describe("StaffCard", () => {
  const mockStaff: User = {
    id: "staff-1",
    username: "staff1",
    role: "staff",
    branch_id: "branch-1",
    full_name: "John Doe",
    phone: "+91 9876543210",
    is_active: true,
    branch: {
      id: "branch-1",
      name: "Main Branch",
      address: "123 Main St",
      is_main: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
  };

  const mockOnEdit = vi.fn();
  const mockOnDelete = vi.fn();
  const mockOnToggleActive = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Display staff information", () => {
    it("should display staff name and username", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("John Doe")).toBeInTheDocument();
      expect(screen.getByText("@staff1")).toBeInTheDocument();
    });

    it("should display phone number when available", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      const phoneLink = screen.getByLabelText(/call john doe at/i);
      expect(phoneLink).toBeInTheDocument();
      expect(phoneLink).toHaveAttribute("href", "tel:+91 9876543210");
      expect(phoneLink).toHaveTextContent("+91 9876543210");
    });

    it("should not display phone number when not available", () => {
      const staffWithoutPhone: User = { ...mockStaff, phone: "" };
      render(
        <StaffCard
          member={staffWithoutPhone}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByLabelText(/call/i)).not.toBeInTheDocument();
    });

    it("should display branch name when available", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("Main Branch")).toBeInTheDocument();
    });

    it("should not display branch when not available", () => {
      const staffWithoutBranch = { ...mockStaff, branch: undefined };
      render(
        <StaffCard
          member={staffWithoutBranch}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByText("Main Branch")).not.toBeInTheDocument();
    });

    it("should display role badge", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("Staff")).toBeInTheDocument();
      expect(screen.getByLabelText("Role: Staff")).toBeInTheDocument();
    });
  });

  describe("Active/Inactive status", () => {
    it("should show active badge for active staff", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("Active")).toBeInTheDocument();
      expect(screen.getByLabelText("Status: Active")).toBeInTheDocument();
    });

    it("should show inactive badge for inactive staff", () => {
      const inactiveStaff = { ...mockStaff, is_active: false };
      render(
        <StaffCard
          member={inactiveStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("Inactive")).toBeInTheDocument();
      expect(screen.getByLabelText("Status: Inactive")).toBeInTheDocument();
    });

    it("should not show status badge for super admin", () => {
      const superAdmin = { ...mockStaff, role: "super_admin" as const };
      render(
        <StaffCard
          member={superAdmin}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByText("Active")).not.toBeInTheDocument();
      expect(screen.queryByText("Inactive")).not.toBeInTheDocument();
    });
  });

  describe("Toggle button functionality", () => {
    it("should show toggle button when canToggleActive is true", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
        />
      );

      expect(screen.getByText("Deactivate")).toBeInTheDocument();
    });

    it("should not show toggle button for super admin", () => {
      const superAdmin = { ...mockStaff, role: "super_admin" as const };
      render(
        <StaffCard
          member={superAdmin}
          canEdit={false}
          canDelete={false}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
        />
      );

      expect(screen.queryByText("Deactivate")).not.toBeInTheDocument();
      expect(screen.queryByText("Activate")).not.toBeInTheDocument();
    });

    it("should call onToggleActive when toggle button is clicked", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
        />
      );

      const toggleButton = screen.getByText("Deactivate");
      fireEvent.click(toggleButton);

      expect(mockOnToggleActive).toHaveBeenCalledWith(mockStaff);
    });

    it("should show 'Activate' for inactive staff", () => {
      const inactiveStaff = { ...mockStaff, is_active: false };
      render(
        <StaffCard
          member={inactiveStaff}
          canEdit={false}
          canDelete={false}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
        />
      );

      expect(screen.getByText("Activate")).toBeInTheDocument();
    });

    it("should disable toggle button when isTogglingActive is true", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
          isTogglingActive={true}
        />
      );

      const toggleButton = screen.getByLabelText(/deactivate/i);
      expect(toggleButton).toBeDisabled();
    });
  });

  describe("Edit button visibility", () => {
    it("should show edit button when canEdit is true", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={true}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      // The Link has aria-label, find it by role and href
      const editLink = screen.getByRole("link", { name: /edit/i });
      expect(editLink).toBeInTheDocument();
      expect(editLink).toHaveAttribute("href", "/staff/staff-1/edit");
    });

    it("should not show edit button when canEdit is false", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByLabelText(/edit/i)).not.toBeInTheDocument();
    });
  });

  describe("Delete button visibility", () => {
    it("should show delete button when canDelete is true", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      const deleteButton = screen.getByLabelText(/delete john doe/i);
      expect(deleteButton).toBeInTheDocument();
    });

    it("should not show delete button when canDelete is false", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByLabelText(/delete/i)).not.toBeInTheDocument();
    });

    it("should call onDelete when delete button is clicked", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      const deleteButton = screen.getByLabelText(/delete john doe/i);
      fireEvent.click(deleteButton);

      expect(mockOnDelete).toHaveBeenCalledWith(mockStaff);
    });

    it("should disable delete button when isDeleting is true", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          isDeleting={true}
        />
      );

      const deleteButton = screen.getByLabelText(/delete/i);
      expect(deleteButton).toBeDisabled();
    });
  });

  describe("Super admin indicator", () => {
    it("should show protected indicator for super admin", () => {
      const superAdmin = { ...mockStaff, role: "super_admin" as const };
      render(
        <StaffCard
          member={superAdmin}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByText("Protected")).toBeInTheDocument();
      expect(screen.getByLabelText("Super admin account - protected")).toBeInTheDocument();
    });

    it("should not show protected indicator for non-super-admin", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.queryByText("Protected")).not.toBeInTheDocument();
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={true}
          canDelete={true}
          canToggleActive={true}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
          onToggleActive={mockOnToggleActive}
        />
      );

      expect(screen.getByLabelText("Role: Staff")).toBeInTheDocument();
      expect(screen.getByLabelText("Status: Active")).toBeInTheDocument();
      // Edit link can be found by role and name or by href
      const editLink = screen.getByRole("link", { name: /edit/i });
      expect(editLink).toBeInTheDocument();
      expect(editLink).toHaveAttribute("href", `/staff/${mockStaff.id}/edit`);
      expect(screen.getByLabelText(`Delete ${mockStaff.full_name}`)).toBeInTheDocument();
      expect(screen.getByLabelText(`Deactivate ${mockStaff.full_name}`)).toBeInTheDocument();
    });

    it("should have proper ARIA labels for phone link", () => {
      render(
        <StaffCard
          member={mockStaff}
          canEdit={false}
          canDelete={false}
          onEdit={mockOnEdit}
          onDelete={mockOnDelete}
        />
      );

      expect(screen.getByLabelText(/call john doe at/i)).toBeInTheDocument();
    });
  });
});

