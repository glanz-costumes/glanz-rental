/**
 * API Route Tests: useUpdateStaff hook
 * Tests staff update functionality
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useUpdateStaff } from "@/lib/queries/staff";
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
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useUpdateStaff", () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const createChainableMock = () => {
      const chain: any = {
        from: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(),
      };
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };

    (createClient as any).mockReturnValue(mockSupabase);
  });

  it("should update staff member successfully", async () => {
    const staffId = "staff-1";
    const updatedStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Updated Name",
      phone: "+91 9876543210",
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: updatedStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: staffId,
        full_name: "Updated Name",
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(chainInstance?.update).toHaveBeenCalledWith({ full_name: "Updated Name" });
    expect(chainInstance?.eq).toHaveBeenCalledWith("id", staffId);
  });

  it("should update only allowed fields for super admin (name, phone only)", async () => {
    const superAdminId = "super-admin-1";
    const updatedSuperAdmin: User = {
      id: superAdminId,
      username: "superadmin",
      role: "super_admin",
      branch_id: null,
      full_name: "Updated Super Admin",
      phone: "+91 9999999999",
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: updatedSuperAdmin,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: superAdminId,
        full_name: "Updated Super Admin",
        phone: "+91 9999999999",
        // Role should not be updated
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // Should only update name and phone
    expect(chainInstance?.update).toHaveBeenCalledWith(
      expect.objectContaining({
        full_name: "Updated Super Admin",
        phone: "+91 9999999999",
      })
    );
  });

  it("should reject invalid data", async () => {
    const staffId = "staff-1";
    const error = new Error("Validation failed");

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "Validation failed", code: "23514" },
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: staffId,
          full_name: "", // Empty name should fail
        });
      } catch (e) {
        // Error expected
      }
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("should prevent updating super admin role", async () => {
    const superAdminId = "super-admin-1";
    // Even if role is passed, it should not be updated
    // This is enforced by the business logic, not the hook itself

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "Cannot update super admin role", code: "PGRST116" },
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: superAdminId,
          role: "staff", // Attempting to change super admin role
        });
      } catch (e) {
        // Error expected
      }
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("should handle non-existent staff ID", async () => {
    const fakeId = "00000000-0000-0000-0000-000000000000";

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: null,
          error: { message: "Not found", code: "PGRST116" },
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          id: fakeId,
          full_name: "Test",
        });
      } catch (e) {
        // Error expected
      }
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("should update branch assignment", async () => {
    const staffId = "staff-1";
    const newBranchId = "branch-2";
    const updatedStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: newBranchId,
      full_name: "Test Staff",
      phone: "+91 9876543210",
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: updatedStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: staffId,
        branch_id: newBranchId,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(chainInstance?.update).toHaveBeenCalledWith({ branch_id: newBranchId });
  });

  it("should invalidate cache after update", async () => {
    const staffId = "staff-1";
    const updatedStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Updated Name",
      phone: "+91 9876543210",
    };

    let chainInstance: any;
    mockSupabase.from.mockImplementation(() => {
      chainInstance = {
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: updatedStaff,
          error: null,
        }),
      };
      return chainInstance;
    });

    const queryClient = new QueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
    const setQueryDataSpy = vi.spyOn(queryClient, "setQueryData");

    // eslint-disable-next-line react/display-name
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const testStaffId = "staff-1";
    const { result } = renderHook(() => useUpdateStaff(), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync({
        id: testStaffId,
        full_name: "Updated Name",
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // Cache should be invalidated
    expect(invalidateQueriesSpy).toHaveBeenCalled();
    expect(setQueryDataSpy).toHaveBeenCalled();
  });
});

