/**
 * Unit tests for PageHeader component
 * 
 * @module __tests__/shared/page-header
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

describe("PageHeader", () => {
  it("should render with title only", () => {
    render(<PageHeader title="Branches" />);

    expect(screen.getByText("Branches")).toBeInTheDocument();
  });

  it("should render with title and description", () => {
    render(
      <PageHeader
        title="Branches"
        description="Manage your branch locations"
      />
    );

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.getByText("Manage your branch locations")).toBeInTheDocument();
  });

  it("should not render description when not provided", () => {
    render(<PageHeader title="Branches" />);

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.queryByText("Manage")).not.toBeInTheDocument();
  });

  it("should render with actions", () => {
    render(
      <PageHeader
        title="Branches"
        actions={<Button>Add Branch</Button>}
      />
    );

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.getByText("Add Branch")).toBeInTheDocument();
  });

  it("should not render actions when not provided", () => {
    render(<PageHeader title="Branches" />);

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.queryByText("Add Branch")).not.toBeInTheDocument();
  });

  it("should render with children", () => {
    render(
      <PageHeader title="Branches">
        <div data-testid="header-children">Filter Content</div>
      </PageHeader>
    );

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.getByTestId("header-children")).toBeInTheDocument();
  });

  it("should not render children when not provided", () => {
    render(<PageHeader title="Branches" />);

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.queryByTestId("header-children")).not.toBeInTheDocument();
  });

  it("should apply custom className", () => {
    const { container } = render(
      <PageHeader title="Branches" className="custom-header-class" />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render with all props", () => {
    render(
      <PageHeader
        title="Branches"
        description="Manage branches"
        actions={<Button>Add</Button>}
        className="custom-class"
      >
        <div data-testid="children">Children</div>
      </PageHeader>
    );

    expect(screen.getByText("Branches")).toBeInTheDocument();
    expect(screen.getByText("Manage branches")).toBeInTheDocument();
    expect(screen.getByText("Add")).toBeInTheDocument();
    expect(screen.getByTestId("children")).toBeInTheDocument();
  });
});

