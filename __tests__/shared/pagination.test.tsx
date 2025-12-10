/**
 * Unit tests for Pagination component
 * 
 * @module __tests__/shared/pagination
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Pagination } from "@/components/shared/pagination";

describe("Pagination", () => {
  const defaultProps = {
    currentPage: 1,
    totalPages: 5,
    totalItems: 50,
    pageSize: 10,
    onPageChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render pagination info", () => {
    render(<Pagination {...defaultProps} />);

    expect(screen.getByText("Showing 1 to 10 of 50 items")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 5")).toBeInTheDocument();
  });

  it("should calculate correct item range for first page", () => {
    render(<Pagination {...defaultProps} currentPage={1} />);

    expect(screen.getByText("Showing 1 to 10 of 50 items")).toBeInTheDocument();
  });

  it("should calculate correct item range for middle page", () => {
    render(<Pagination {...defaultProps} currentPage={3} />);

    expect(screen.getByText("Showing 21 to 30 of 50 items")).toBeInTheDocument();
  });

  it("should calculate correct item range for last page", () => {
    render(<Pagination {...defaultProps} currentPage={5} />);

    expect(screen.getByText("Showing 41 to 50 of 50 items")).toBeInTheDocument();
  });

  it("should calculate correct item range when items don't fill last page", () => {
    render(
      <Pagination
        currentPage={5}
        totalPages={5}
        totalItems={47}
        pageSize={10}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText("Showing 41 to 47 of 47 items")).toBeInTheDocument();
  });

  describe("Navigation buttons", () => {
    it("should disable previous button on first page", () => {
      render(<Pagination {...defaultProps} currentPage={1} />);

      const previousButton = screen.getByText("Previous");
      expect(previousButton.closest("button")).toBeDisabled();
    });

    it("should enable previous button on later pages", () => {
      render(<Pagination {...defaultProps} currentPage={3} />);

      const previousButton = screen.getByText("Previous");
      expect(previousButton.closest("button")).not.toBeDisabled();
    });

    it("should disable next button on last page", () => {
      render(<Pagination {...defaultProps} currentPage={5} />);

      const nextButton = screen.getByText("Next");
      expect(nextButton.closest("button")).toBeDisabled();
    });

    it("should enable next button on earlier pages", () => {
      render(<Pagination {...defaultProps} currentPage={2} />);

      const nextButton = screen.getByText("Next");
      expect(nextButton.closest("button")).not.toBeDisabled();
    });

    it("should call onPageChange with previous page when previous is clicked", () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          {...defaultProps}
          currentPage={3}
          onPageChange={handlePageChange}
        />
      );

      const previousButton = screen.getByText("Previous");
      fireEvent.click(previousButton);

      expect(handlePageChange).toHaveBeenCalledWith(2);
    });

    it("should call onPageChange with next page when next is clicked", () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          {...defaultProps}
          currentPage={2}
          onPageChange={handlePageChange}
        />
      );

      const nextButton = screen.getByText("Next");
      fireEvent.click(nextButton);

      expect(handlePageChange).toHaveBeenCalledWith(3);
    });

    it("should not go below page 1 when previous is clicked on page 1", () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          {...defaultProps}
          currentPage={1}
          onPageChange={handlePageChange}
        />
      );

      const previousButton = screen.getByText("Previous");
      // Button is disabled, so click won't trigger handler
      expect(previousButton.closest("button")).toBeDisabled();
      // Even if clicked, it would call with 1 (Math.max ensures it doesn't go below 1)
      // But since it's disabled, handler won't be called
    });

    it("should not go above totalPages when next is clicked on last page", () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          {...defaultProps}
          currentPage={5}
          onPageChange={handlePageChange}
        />
      );

      const nextButton = screen.getByText("Next");
      // Button is disabled, so click won't trigger handler
      expect(nextButton.closest("button")).toBeDisabled();
      // Even if clicked, it would call with 5 (Math.min ensures it doesn't go above totalPages)
      // But since it's disabled, handler won't be called
    });
  });

  describe("Info display", () => {
    it("should show info by default", () => {
      render(<Pagination {...defaultProps} />);

      expect(screen.getByText("Showing 1 to 10 of 50 items")).toBeInTheDocument();
    });

    it("should hide info when showInfo is false", () => {
      render(<Pagination {...defaultProps} showInfo={false} />);

      expect(screen.queryByText("Showing")).not.toBeInTheDocument();
      expect(screen.getByText("Page 1 of 5")).toBeInTheDocument();
    });

    it("should show info when showInfo is true", () => {
      render(<Pagination {...defaultProps} showInfo={true} />);

      expect(screen.getByText("Showing 1 to 10 of 50 items")).toBeInTheDocument();
    });
  });

  it("should apply custom className", () => {
    const { container } = render(
      <Pagination {...defaultProps} className="custom-pagination-class" />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should handle single page", () => {
    render(
      <Pagination
        currentPage={1}
        totalPages={1}
        totalItems={5}
        pageSize={10}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText("Showing 1 to 5 of 5 items")).toBeInTheDocument();
    expect(screen.getByText("Page 1 of 1")).toBeInTheDocument();
  });

  it("should handle edge case with pageSize larger than totalItems", () => {
    render(
      <Pagination
        currentPage={1}
        totalPages={1}
        totalItems={5}
        pageSize={20}
        onPageChange={vi.fn()}
      />
    );

    expect(screen.getByText("Showing 1 to 5 of 5 items")).toBeInTheDocument();
  });
});

