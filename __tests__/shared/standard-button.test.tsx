/**
 * Tests for components/shared/standard-button.tsx
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StandardButton } from "@/components/shared/standard-button";
import { Plus } from "lucide-react";

describe("StandardButton", () => {
  it("should render button with children", () => {
    render(<StandardButton>Click Me</StandardButton>);
    expect(screen.getByRole("button", { name: /click me/i })).toBeInTheDocument();
  });

  it("should call onClick when clicked", async () => {
    const handleClick = vi.fn();
    render(<StandardButton onClick={handleClick}>Click Me</StandardButton>);
    
    const button = screen.getByRole("button", { name: /click me/i });
    await userEvent.click(button);
    
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it("should render with icon", () => {
    render(<StandardButton icon={Plus}>Add</StandardButton>);
    const button = screen.getByRole("button", { name: /add/i });
    expect(button).toBeInTheDocument();
  });

  it("should apply variant classes", () => {
    const { rerender } = render(<StandardButton variant="outline">Outline</StandardButton>);
    let button = screen.getByRole("button", { name: /outline/i });
    expect(button).toHaveClass("border");
    
    rerender(<StandardButton variant="destructive">Destructive</StandardButton>);
    button = screen.getByRole("button", { name: /destructive/i });
    expect(button).toHaveClass("shadow-md");
  });

  it("should be disabled when disabled prop is true", () => {
    render(<StandardButton disabled>Disabled</StandardButton>);
    const button = screen.getByRole("button", { name: /disabled/i });
    expect(button).toBeDisabled();
  });

  it("should be disabled when loading", () => {
    render(<StandardButton loading>Loading</StandardButton>);
    const button = screen.getByRole("button", { name: /loading/i });
    expect(button).toBeDisabled();
  });

  it("should show loading state", () => {
    render(<StandardButton loading>Loading</StandardButton>);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("should set button type", () => {
    render(<StandardButton type="submit">Submit</StandardButton>);
    const button = screen.getByRole("button", { name: /submit/i });
    expect(button).toHaveAttribute("type", "submit");
  });

  it("should apply custom className", () => {
    render(<StandardButton className="custom-class">Custom</StandardButton>);
    const button = screen.getByRole("button", { name: /custom/i });
    expect(button).toHaveClass("custom-class");
  });
});

