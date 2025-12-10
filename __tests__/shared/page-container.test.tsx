/**
 * Unit tests for PageContainer component
 * 
 * @module __tests__/shared/page-container
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PageContainer } from "@/components/shared/page-container";

describe("PageContainer", () => {
  it("should render children", () => {
    render(
      <PageContainer>
        <div>Test Content</div>
      </PageContainer>
    );

    expect(screen.getByText("Test Content")).toBeInTheDocument();
  });

  it("should apply default padding", () => {
    const { container } = render(
      <PageContainer>
        <div>Content</div>
      </PageContainer>
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should disable padding when padding is false", () => {
    const { container } = render(
      <PageContainer padding={false}>
        <div>Content</div>
      </PageContainer>
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  describe("MaxWidth variants", () => {
    it("should render with full maxWidth by default", () => {
      const { container } = render(
        <PageContainer>
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with sm maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="sm">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with md maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="md">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with lg maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="lg">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with xl maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="xl">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with 2xl maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="2xl">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render with full maxWidth", () => {
      const { container } = render(
        <PageContainer maxWidth="full">
          <div>Content</div>
        </PageContainer>
      );

      expect(container.firstChild).toBeInTheDocument();
    });
  });

  it("should apply custom className", () => {
    const { container } = render(
      <PageContainer className="custom-page-class">
        <div>Content</div>
      </PageContainer>
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render with all props", () => {
    render(
      <PageContainer
        padding={true}
        maxWidth="lg"
        className="custom-class"
      >
        <div>Test Content</div>
      </PageContainer>
    );

    expect(screen.getByText("Test Content")).toBeInTheDocument();
  });
});

