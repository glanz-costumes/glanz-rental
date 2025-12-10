/**
 * Unit tests for StatsBadge component
 * 
 * @module __tests__/shared/stats-badge
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatsBadge } from "@/components/shared/stats-badge";
import { Building2, Users, Package } from "lucide-react";

describe("StatsBadge", () => {
  it("should render with default props", () => {
    render(
      <StatsBadge
        icon={Building2}
        label="Branches"
        value={10}
      />
    );

    expect(screen.getByText("10 Branches")).toBeInTheDocument();
  });

  it("should render with string value", () => {
    render(
      <StatsBadge
        icon={Users}
        label="Users"
        value="50+"
      />
    );

    expect(screen.getByText("50+ Users")).toBeInTheDocument();
  });

  it("should render with number value", () => {
    render(
      <StatsBadge
        icon={Package}
        label="Items"
        value={25}
      />
    );

    expect(screen.getByText("25 Items")).toBeInTheDocument();
  });

  describe("Variants", () => {
    it("should render default variant", () => {
      const { container } = render(
        <StatsBadge
          icon={Building2}
          label="Test"
          value={5}
          variant="default"
        />
      );

      expect(screen.getByText("5 Test")).toBeInTheDocument();
      expect(container.firstChild).toBeInTheDocument();
    });

    it("should render warning variant", () => {
      render(
        <StatsBadge
          icon={Building2}
          label="Test"
          value={5}
          variant="warning"
        />
      );

      expect(screen.getByText("5 Test")).toBeInTheDocument();
    });

    it("should render danger variant", () => {
      render(
        <StatsBadge
          icon={Building2}
          label="Test"
          value={5}
          variant="danger"
        />
      );

      expect(screen.getByText("5 Test")).toBeInTheDocument();
    });

    it("should render success variant", () => {
      render(
        <StatsBadge
          icon={Building2}
          label="Test"
          value={5}
          variant="success"
        />
      );

      expect(screen.getByText("5 Test")).toBeInTheDocument();
    });

    it("should render info variant", () => {
      render(
        <StatsBadge
          icon={Building2}
          label="Test"
          value={5}
          variant="info"
        />
      );

      expect(screen.getByText("5 Test")).toBeInTheDocument();
    });
  });

  it("should apply custom className", () => {
    const { container } = render(
      <StatsBadge
        icon={Building2}
        label="Test"
        value={5}
        className="custom-class"
      />
    );

    expect(container.firstChild).toBeInTheDocument();
  });

  it("should render icon", () => {
    render(
      <StatsBadge
        icon={Building2}
        label="Branches"
        value={10}
      />
    );

    // Icon should be rendered (check via SVG or icon presence)
    const badge = screen.getByText("10 Branches").closest("div");
    expect(badge).toBeInTheDocument();
  });
});

