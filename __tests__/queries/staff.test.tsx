/**
 * Tests for lib/queries/staff.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useStaff, useStaffMember } from "@/lib/queries/staff";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@/lib/types";
import React from "react";

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

// Create a test wrapper with QueryClient
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
  // eslint-disable-next-line react/display-name
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useStaff", () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const createChainableMock = () => {
      const chain: any = {
        select: vi.fn().mockReturnThis(),
        from: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        or: vi.fn().mockReturnThis(),
      };
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };

    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("should fetch all staff when branchId is not provided (super admin)", async () => {
    const mockStaff: User[] = [
      {
        id: "staff-1",
        username: "staff1",
        role: "staff",
        branch_id: "branch-1",
        full_name: "Staff 1",
        phone: "+91 1234567890",
      },
      {
        id: "staff-2",
        username: "staff2",
        role: "staff",
        branch_id: "branch-2",
        full_name: "Staff 2",
        phone: "+91 1234567890",
      },
    ];

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: mockStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaff(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockStaff);
    expect(mockSupabase.from).toHaveBeenCalledWith("profiles");
    expect(chainInstance?.select).toHaveBeenCalledWith("*, branch:branches(*)");
    expect(chainInstance?.order).toHaveBeenCalledWith("full_name", { ascending: true });
  });

  it("should filter by branch when branchId is provided (branch admin)", async () => {
    const branchId = "branch-1";
    const mockStaff: User[] = [
      {
        id: "staff-1",
        username: "staff1",
        role: "staff",
        branch_id: branchId,
        full_name: "Staff 1",
        phone: "+91 1234567890",
      },
    ];

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        or: vi.fn().mockResolvedValue({
          data: mockStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaff(branchId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockStaff);
    expect(chainInstance?.or).toHaveBeenCalledWith(`branch_id.eq.${branchId},role.eq.super_admin`);
  });

  it("should include super admins in filtered results", async () => {
    const branchId = "branch-1";
    const mockStaff: User[] = [
      {
        id: "staff-1",
        username: "staff1",
        role: "staff",
        branch_id: branchId,
        full_name: "Staff 1",
        phone: "+91 1234567890",
      },
      {
        id: "super-admin-1",
        username: "superadmin",
        role: "super_admin",
        branch_id: null,
        full_name: "Super Admin",
        phone: "+91 1234567890",
      },
    ];

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        or: vi.fn().mockResolvedValue({
          data: mockStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaff(branchId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockStaff);
    // Should include both branch staff and super admin
    expect(result.current.data?.some((s) => s.role === "super_admin")).toBe(true);
  });

  it("should handle errors", async () => {
    const error = new Error("Database error");
    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockRejectedValue(error),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaff(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);
  });

  it("should return empty array when no staff found", async () => {
    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [],
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaff(), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([]);
  });
});

describe("useStaffMember", () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const createChainableMock = () => {
      const chain: any = {
        select: vi.fn().mockReturnThis(),
        from: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn(),
      };
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };

    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("should fetch single staff member", async () => {
    const staffId = "staff-1";
    const mockStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Staff 1",
      phone: "+91 1234567890",
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaffMember(staffId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockStaff);
    expect(mockSupabase.from).toHaveBeenCalledWith("profiles");
    expect(chainInstance?.eq).toHaveBeenCalledWith("id", staffId);
    expect(chainInstance?.single).toHaveBeenCalled();
  });

  it("should not fetch when staffId is empty", () => {
    const { result } = renderHook(() => useStaffMember(""), {
      wrapper: createWrapper(),
    });

    expect(result.current.isFetching).toBe(false);
    expect(mockSupabase.from).not.toHaveBeenCalled();
  });

  it("should handle non-existent staff ID", async () => {
    const staffId = "non-existent-id";
    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "Not found", code: "PGRST116" },
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaffMember(staffId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });

  it("should handle errors", async () => {
    const staffId = "staff-1";
    const error = new Error("Database error");
    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockRejectedValue(error),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaffMember(staffId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);
  });

  it("should include branch relation in query", async () => {
    const staffId = "staff-1";
    const mockStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Staff 1",
      phone: "+91 1234567890",
      branch: {
        id: "branch-1",
        name: "Branch 1",
        address: "123 Main St",
        is_main: false,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useStaffMember(staffId), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(chainInstance?.select).toHaveBeenCalledWith("*, branch:branches(*)");
    expect(result.current.data?.branch).toBeDefined();
  });
});

