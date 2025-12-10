/**
 * Unit tests for EmptyState component
 * 
 * @module __tests__/shared/empty-state
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EmptyState } from "@/components/shared/empty-state";
import { Building2, Package } from "lucide-react";

describe("EmptyState", () => {
  it("should render with title only", () => {
    render(<EmptyState title="No branches found" />);

    expect(screen.getByText("No branches found")).toBeInTheDocument();
  });

  it("should render with title and description", () => {
    render(
      <EmptyState
        title="No data"
        description="There are no items to display"
      />
    );

    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(screen.getByText("There are no items to display")).toBeInTheDocument();
  });

  it("should render with icon", () => {
    render(
      <EmptyState
        title="Empty"
        icon={<Building2 data-testid="empty-icon" />}
      />
    );

    expect(screen.getByText("Empty")).toBeInTheDocument();
    expect(screen.getByTestId("empty-icon")).toBeInTheDocument();
  });

  it("should not render icon when not provided", () => {
    render(<EmptyState title="No items" />);

    expect(screen.getByText("No items")).toBeInTheDocument();
    expect(screen.queryByTestId("empty-icon")).not.toBeInTheDocument();
  });

  it("should not render description when not provided", () => {
    render(<EmptyState title="Empty" />);

    expect(screen.getByText("Empty")).toBeInTheDocument();
    expect(screen.queryByText("There are no items")).not.toBeInTheDocument();
  });

  describe("Action Button", () => {
    it("should render action button and handle click", () => {
      const handleClick = vi.fn();
      render(
        <EmptyState
          title="Empty"
          action={{
            label: "Create New",
            onClick: handleClick,
          }}
        />
      );

      const button = screen.getByText("Create New");
      expect(button).toBeInTheDocument();

      fireEvent.click(button);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it("should render action with default variant", () => {
      const handleClick = vi.fn();
      render(
        <EmptyState
          title="Empty"
          action={{
            label: "Action",
            onClick: handleClick,
          }}
        />
      );

      expect(screen.getByText("Action")).toBeInTheDocument();
    });

    it("should render action with outline variant", () => {
      const handleClick = vi.fn();
      render(
        <EmptyState
          title="Empty"
          action={{
            label: "Action",
            onClick: handleClick,
            variant: "outline",
          }}
        />
      );

      expect(screen.getByText("Action")).toBeInTheDocument();
    });

    it("should not render action when not provided", () => {
      render(<EmptyState title="Empty" />);

      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
  });

  it("should apply custom className", () => {
    const { container } = render(
      <EmptyState
        title="Empty"
        className="custom-class"
      />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render all props together", () => {
    const handleClick = vi.fn();
    render(
      <EmptyState
        title="No branches"
        description="Create your first branch to get started"
        icon={<Package data-testid="icon" />}
        action={{
          label: "Create Branch",
          onClick: handleClick,
          variant: "default",
        }}
        className="custom-class"
      />
    );

    expect(screen.getByText("No branches")).toBeInTheDocument();
    expect(screen.getByText("Create your first branch to get started")).toBeInTheDocument();
    expect(screen.getByTestId("icon")).toBeInTheDocument();
    expect(screen.getByText("Create Branch")).toBeInTheDocument();
  });
});

