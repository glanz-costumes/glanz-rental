/**
 * Tests for lib/utils/cn.ts
 * @vitest-environment node
 */

import { describe, it, expect } from "vitest";
import { cn } from "@/lib/utils/cn";

describe("cn", () => {
  it("should merge class names", () => {
    const result = cn("class1", "class2");
    expect(result).toContain("class1");
    expect(result).toContain("class2");
  });

  it("should handle conditional classes", () => {
    const result = cn("base", true && "conditional");
    expect(result).toContain("base");
    expect(result).toContain("conditional");
  });

  it("should handle arrays", () => {
    const result = cn(["class1", "class2"]);
    expect(result).toContain("class1");
    expect(result).toContain("class2");
  });

  it("should handle objects", () => {
    const result = cn({ class1: true, class2: false });
    expect(result).toContain("class1");
    expect(result).not.toContain("class2");
  });

  it("should merge Tailwind classes correctly", () => {
    const result = cn("px-2 py-1", "px-4");
    // Should merge and keep px-4 (last one wins)
    expect(result).toContain("px-4");
  });
});

