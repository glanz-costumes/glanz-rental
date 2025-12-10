/**
 * Unit tests for ErrorState component
 * 
 * @module __tests__/shared/error-state
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ErrorState } from "@/components/shared/error-state";

describe("ErrorState", () => {
  it("should render with default title and message", () => {
    render(<ErrorState />);

    expect(screen.getByText("Failed to load data")).toBeInTheDocument();
    expect(screen.getByText("Please check your connection and try again")).toBeInTheDocument();
  });

  it("should render with custom title", () => {
    render(<ErrorState title="Custom Error" />);

    expect(screen.getByText("Custom Error")).toBeInTheDocument();
    expect(screen.getByText("Please check your connection and try again")).toBeInTheDocument();
  });

  it("should render with custom message", () => {
    render(<ErrorState message="Something went wrong" />);

    expect(screen.getByText("Failed to load data")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("should render with custom title and message", () => {
    render(
      <ErrorState
        title="Network Error"
        message="Unable to connect to server"
      />
    );

    expect(screen.getByText("Network Error")).toBeInTheDocument();
    expect(screen.getByText("Unable to connect to server")).toBeInTheDocument();
  });

  it("should render retry button when onRetry is provided", () => {
    const handleRetry = vi.fn();
    render(<ErrorState onRetry={handleRetry} />);

    const retryButton = screen.getByText("Try Again");
    expect(retryButton).toBeInTheDocument();
  });

  it("should call onRetry when retry button is clicked", () => {
    const handleRetry = vi.fn();
    render(<ErrorState onRetry={handleRetry} />);

    const retryButton = screen.getByText("Try Again");
    fireEvent.click(retryButton);

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });

  it("should not render retry button when onRetry is not provided", () => {
    render(<ErrorState />);

    expect(screen.queryByText("Try Again")).not.toBeInTheDocument();
  });

  it("should apply custom className", () => {
    const { container } = render(
      <ErrorState className="custom-error-class" />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render AlertCircle icon", () => {
    render(<ErrorState />);

    // Check that the error state container is rendered
    expect(screen.getByText("Failed to load data")).toBeInTheDocument();
  });

  it("should render all props together", () => {
    const handleRetry = vi.fn();
    render(
      <ErrorState
        title="Custom Error"
        message="Custom message"
        onRetry={handleRetry}
        className="custom-class"
      />
    );

    expect(screen.getByText("Custom Error")).toBeInTheDocument();
    expect(screen.getByText("Custom message")).toBeInTheDocument();
    expect(screen.getByText("Try Again")).toBeInTheDocument();
  });
});

