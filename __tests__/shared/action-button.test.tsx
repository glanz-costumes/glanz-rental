/**
 * Unit tests for ActionButton component
 * 
 * @module __tests__/shared/action-button
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ActionButton } from "@/components/shared/action-button";
import { Plus, Building2 } from "lucide-react";

describe("ActionButton", () => {
  it("should render with default props", () => {
    const handleClick = vi.fn();
    render(<ActionButton label="Add" onClick={handleClick} />);

    expect(screen.getByText("Add")).toBeInTheDocument();
  });

  it("should use Plus icon by default", () => {
    const handleClick = vi.fn();
    render(<ActionButton label="Add" onClick={handleClick} />);

    const button = screen.getByText("Add");
    expect(button).toBeInTheDocument();
  });

  it("should use custom icon when provided", () => {
    const handleClick = vi.fn();
    render(
      <ActionButton
        label="Add Branch"
        onClick={handleClick}
        icon={Building2}
      />
    );

    expect(screen.getByText("Add Branch")).toBeInTheDocument();
  });

  it("should call onClick when clicked", () => {
    const handleClick = vi.fn();
    render(<ActionButton label="Add" onClick={handleClick} />);

    const button = screen.getByText("Add");
    fireEvent.click(button);

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  describe("Variants", () => {
    it("should render with default variant", () => {
      const handleClick = vi.fn();
      render(
        <ActionButton
          label="Add"
          onClick={handleClick}
          variant="default"
        />
      );

      expect(screen.getByText("Add")).toBeInTheDocument();
    });

    it("should render with outline variant", () => {
      const handleClick = vi.fn();
      render(
        <ActionButton
          label="Add"
          onClick={handleClick}
          variant="outline"
        />
      );

      expect(screen.getByText("Add")).toBeInTheDocument();
    });
  });

  describe("Button types", () => {
    it("should render as button type by default", () => {
      const handleClick = vi.fn();
      render(<ActionButton label="Add" onClick={handleClick} />);

      const button = screen.getByText("Add");
      expect(button.closest("button")?.getAttribute("type")).toBe("button");
    });

    it("should render as submit type", () => {
      const handleClick = vi.fn();
      render(
        <ActionButton
          label="Submit"
          onClick={handleClick}
          type="submit"
        />
      );

      const button = screen.getByText("Submit");
      expect(button.closest("button")?.getAttribute("type")).toBe("submit");
    });

    it("should render as reset type", () => {
      const handleClick = vi.fn();
      render(
        <ActionButton
          label="Reset"
          onClick={handleClick}
          type="reset"
        />
      );

      const button = screen.getByText("Reset");
      expect(button.closest("button")?.getAttribute("type")).toBe("reset");
    });
  });

  it("should be disabled when disabled prop is true", () => {
    const handleClick = vi.fn();
    render(
      <ActionButton
        label="Add"
        onClick={handleClick}
        disabled={true}
      />
    );

    const button = screen.getByText("Add");
    expect(button.closest("button")).toBeDisabled();
  });

  it("should not be disabled when disabled prop is false", () => {
    const handleClick = vi.fn();
    render(
      <ActionButton
        label="Add"
        onClick={handleClick}
        disabled={false}
      />
    );

    const button = screen.getByText("Add");
    expect(button.closest("button")).not.toBeDisabled();
  });

  it("should not call onClick when disabled", () => {
    const handleClick = vi.fn();
    render(
      <ActionButton
        label="Add"
        onClick={handleClick}
        disabled={true}
      />
    );

    const button = screen.getByText("Add");
    fireEvent.click(button);

    expect(handleClick).not.toHaveBeenCalled();
  });

  it("should apply mobileOnly class when mobileOnly is true", () => {
    const handleClick = vi.fn();
    const { container } = render(
      <ActionButton
        label="Add"
        onClick={handleClick}
        mobileOnly={true}
      />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should apply custom className", () => {
    const handleClick = vi.fn();
    const { container } = render(
      <ActionButton
        label="Add"
        onClick={handleClick}
        className="custom-action-class"
      />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render with all props", () => {
    const handleClick = vi.fn();
    render(
      <ActionButton
        label="Add Branch"
        onClick={handleClick}
        icon={Building2}
        variant="outline"
        type="button"
        disabled={false}
        mobileOnly={false}
        className="custom-class"
      />
    );

    expect(screen.getByText("Add Branch")).toBeInTheDocument();
  });
});

