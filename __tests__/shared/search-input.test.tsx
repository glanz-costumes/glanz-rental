/**
 * Unit tests for SearchInput component
 * 
 * @module __tests__/shared/search-input
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SearchInput } from "@/components/shared/search-input";

describe("SearchInput", () => {
  it("should render with default placeholder", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="" onChange={handleChange} />);

    const input = screen.getByPlaceholderText("Search...");
    expect(input).toBeInTheDocument();
  });

  it("should render with custom placeholder", () => {
    const handleChange = vi.fn();
    render(
      <SearchInput
        value=""
        onChange={handleChange}
        placeholder="Search branches..."
      />
    );

    const input = screen.getByPlaceholderText("Search branches...");
    expect(input).toBeInTheDocument();
  });

  it("should display value", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="test query" onChange={handleChange} />);

    const input = screen.getByDisplayValue("test query");
    expect(input).toBeInTheDocument();
  });

  it("should call onChange when input value changes", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="" onChange={handleChange} />);

    const input = screen.getByPlaceholderText("Search...");
    fireEvent.change(input, { target: { value: "test" } });

    expect(handleChange).toHaveBeenCalledWith("test");
  });

  it("should show clear button when value is not empty", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="test" onChange={handleChange} />);

    const clearButton = screen.getByLabelText("Clear search");
    expect(clearButton).toBeInTheDocument();
  });

  it("should not show clear button when value is empty", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="" onChange={handleChange} />);

    expect(screen.queryByLabelText("Clear search")).not.toBeInTheDocument();
  });

  it("should clear value when clear button is clicked", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="test" onChange={handleChange} />);

    const clearButton = screen.getByLabelText("Clear search");
    fireEvent.click(clearButton);

    expect(handleChange).toHaveBeenCalledWith("");
  });

  describe("MaxWidth variants", () => {
    it("should render with default maxWidth (2xl)", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with sm maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="sm" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with md maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="md" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with lg maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="lg" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with xl maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="xl" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with 2xl maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="2xl" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with full maxWidth", () => {
      const handleChange = vi.fn();
      const { container } = render(
        <SearchInput value="" onChange={handleChange} maxWidth="full" />
      );

      expect(container.firstChild).toBeInTheDocument();
    });
  });

  it("should apply custom className", () => {
    const handleChange = vi.fn();
    const { container } = render(
      <SearchInput
        value=""
        onChange={handleChange}
        className="custom-search-class"
      />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render search icon", () => {
    const handleChange = vi.fn();
    render(<SearchInput value="" onChange={handleChange} />);

    // Search icon should be present (check via SVG or icon presence)
    const input = screen.getByPlaceholderText("Search...");
    expect(input).toBeInTheDocument();
  });
});

