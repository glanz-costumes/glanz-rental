/**
 * Tests for lib/utils/branches.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { getMainBranchId, getMainBranch } from "@/lib/utils/branches";
import { createClient } from "@/lib/supabase/client";

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

describe("getMainBranchId", () => {
  let mockSupabase: any;

  beforeEach(() => {
    // Create a proper chainable mock
    const createChainableMock = () => {
      const chain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(), // limit returns chain for maybeSingle
        order: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(),
      };
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };
    
    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("should return main branch ID when is_main is true", async () => {
    // Set up the mock to return a chain with maybeSingle configured
    // The issue is that from() creates a new chain each time, so we need to
    // configure it so that when from() is called, it returns a chain with maybeSingle set up
    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { id: "main-branch-id" },
          error: null,
        }),
      };
      return chainInstance;
    });

    const result = await getMainBranchId();
    expect(result).toBe("main-branch-id");
    expect(mockSupabase.from).toHaveBeenCalledWith("branches");
    expect(chainInstance?.eq).toHaveBeenCalledWith("is_main", true);
    expect(chainInstance?.limit).toHaveBeenCalledWith(1);
  });

  it("should fallback to first branch when no main branch exists", async () => {
    const chain1 = mockSupabase.from("branches");
    chain1.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    // Create a new chain for the fallback query
    const createFallbackChain = () => {
      return {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({
          data: [{ id: "first-branch-id" }],
          error: null,
        }),
      };
    };

    // Mock the second from() call to return the fallback chain
    (mockSupabase.from as any).mockReturnValueOnce(chain1).mockReturnValueOnce(createFallbackChain());

    const result = await getMainBranchId();
    expect(result).toBe("first-branch-id");
  });

  it("should return null when no branches exist", async () => {
    const chain1 = mockSupabase.from("branches");
    chain1.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    const createFallbackChain = () => {
      return {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      };
    };

    (mockSupabase.from as any).mockReset();
    (mockSupabase.from as any)
      .mockReturnValueOnce(chain1)
      .mockReturnValueOnce(createFallbackChain());

    const result = await getMainBranchId();
    expect(result).toBeNull();
  });

  it("should return null on error", async () => {
    const chain = mockSupabase.from("branches");
    chain.maybeSingle.mockRejectedValueOnce(new Error("Database error"));

    const result = await getMainBranchId();
    expect(result).toBeNull();
  });
});

describe("getMainBranch", () => {
  let mockSupabase: any;

  beforeEach(() => {
    // Create a proper chainable mock
    const createChainableMock = () => {
      const chain: any = {
        select: vi.fn(),
        eq: vi.fn(),
        limit: vi.fn(),
        order: vi.fn(),
        maybeSingle: vi.fn(),
      };
      // Make all methods return the chain itself for chaining
      chain.select.mockReturnValue(chain);
      chain.eq.mockReturnValue(chain);
      chain.limit.mockReturnValue(chain);
      chain.order.mockReturnValue(chain);
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };
    
    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("should return main branch when is_main is true", async () => {
    const branchData = {
      id: "main-branch-id",
      name: "Main Branch",
      address: "123 Main St",
      is_main: true,
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: branchData,
          error: null,
        }),
      };
      return chainInstance;
    });

    const result = await getMainBranch();
    expect(result).toEqual(branchData);
  });

  it("should fallback to first branch when no main branch exists", async () => {
    const chain1 = mockSupabase.from("branches");
    chain1.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    const branchData = {
      id: "first-branch-id",
      name: "First Branch",
      address: "456 First St",
      is_main: false,
    };

    const createFallbackChain = () => {
      return {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({
          data: [branchData],
          error: null,
        }), // limit() returns a promise directly for getMainBranch
      };
    };

    (mockSupabase.from as any).mockReset();
    (mockSupabase.from as any)
      .mockReturnValueOnce(chain1)
      .mockReturnValueOnce(createFallbackChain());

    const result = await getMainBranch();
    expect(result).toEqual(branchData);
  });

  it("should return null when no branches exist", async () => {
    const chain1 = mockSupabase.from("branches");
    chain1.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    const chain2 = mockSupabase.from("branches");
    chain2.limit.mockResolvedValueOnce({
      data: [],
      error: null,
    });

    const result = await getMainBranch();
    expect(result).toBeNull();
  });

  it("should return null on error", async () => {
    const chain = mockSupabase.from("branches");
    chain.maybeSingle.mockRejectedValueOnce(new Error("Database error"));

    const result = await getMainBranch();
    expect(result).toBeNull();
  });
});

