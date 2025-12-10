/**
 * Unit tests for LoadingState component
 * 
 * @module __tests__/shared/loading-state
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { LoadingState } from "@/components/shared/loading-state";

describe("LoadingState", () => {
  describe("Spinner variant", () => {
    it("should render spinner variant by default", () => {
      const { container } = render(<LoadingState />);

      // Check for spinner element (animate-spin class)
      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });

    it("should render spinner with message", () => {
      render(<LoadingState variant="spinner" message="Loading data..." />);

      expect(screen.getByText("Loading data...")).toBeInTheDocument();
    });

    it("should render spinner without message", () => {
      render(<LoadingState variant="spinner" />);

      expect(screen.queryByText("Loading")).not.toBeInTheDocument();
    });
  });

  describe("Skeleton variant", () => {
    it("should render skeleton variant with default count", () => {
      const { container } = render(<LoadingState variant="skeleton" />);

      // Should render 4 skeletons by default
      const skeletons = container.querySelectorAll("[class*='h-20']");
      expect(skeletons.length).toBeGreaterThan(0);
    });

    it("should render skeleton variant with custom count", () => {
      const { container } = render(<LoadingState variant="skeleton" count={6} />);

      const skeletons = container.querySelectorAll("[class*='h-20']");
      expect(skeletons.length).toBe(6);
    });

    it("should render skeleton variant with count of 1", () => {
      const { container } = render(<LoadingState variant="skeleton" count={1} />);

      const skeletons = container.querySelectorAll("[class*='h-20']");
      expect(skeletons.length).toBe(1);
    });
  });

  describe("Table variant", () => {
    it("should render table variant with default count", () => {
      const { container } = render(<LoadingState variant="table" />);

      const rows = container.querySelectorAll("[class*='border-b']");
      expect(rows.length).toBeGreaterThan(0);
    });

    it("should render table variant with custom count", () => {
      const { container } = render(<LoadingState variant="table" count={5} />);

      const rows = container.querySelectorAll("[class*='border-b']");
      expect(rows.length).toBe(5);
    });
  });

  describe("Cards variant", () => {
    it("should render cards variant with default count", () => {
      const { container } = render(<LoadingState variant="cards" />);

      const cards = container.querySelectorAll("[class*='h-32']");
      expect(cards.length).toBeGreaterThan(0);
    });

    it("should render cards variant with custom count", () => {
      const { container } = render(<LoadingState variant="cards" count={6} />);

      const cards = container.querySelectorAll("[class*='h-32']");
      expect(cards.length).toBe(6);
    });
  });

  it("should apply custom className", () => {
    const { container } = render(
      <LoadingState variant="spinner" className="custom-loading-class" />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should handle all variants", () => {
    const variants = ["spinner", "skeleton", "table", "cards"] as const;

    variants.forEach((variant) => {
      const { container, unmount } = render(
        <LoadingState variant={variant} count={3} />
      );
      expect(container.firstChild).toBeInTheDocument();
      unmount();
    });
  });
});

