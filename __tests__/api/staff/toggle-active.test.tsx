/**
 * API Route Tests: useToggleStaffActive hook
 * Tests staff active/inactive toggle functionality
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useToggleStaffActive } from "@/lib/queries/staff";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@/lib/types";
import React from "react";

// Mock fetch globally
global.fetch = vi.fn();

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
  // eslint-disable-next-line react/display-name
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe("useToggleStaffActive", () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();

    const createChainableMock = () => {
      const chain: any = {
        from: vi.fn().mockReturnThis(),
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn(),
      };
      return chain;
    };

    mockSupabase = {
      from: vi.fn().mockImplementation(() => createChainableMock()),
    };

    (createClient as any).mockReturnValue(mockSupabase);
    
    // Mock fetch for API routes
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ data: null }),
    });
  });

  it("should activate inactive staff member", async () => {
    const staffId = "staff-1";
    const activatedStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Test Staff",
      phone: "+91 9876543210",
      is_active: true,
    };

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: activatedStaff }),
    });

    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        staffId,
        isActive: true,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(global.fetch).toHaveBeenCalledWith("/api/staff/toggle-active", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ staffId, isActive: true }),
    }));
    expect(result.current.data?.is_active).toBe(true);
  });

  it("should deactivate active staff member", async () => {
    const staffId = "staff-1";
    const deactivatedStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Test Staff",
      phone: "+91 9876543210",
      is_active: false,
    };

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: deactivatedStaff }),
    });

    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        staffId,
        isActive: false,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.is_active).toBe(false);
  });

  it("should prevent deactivating super admin", async () => {
    const superAdminId = "super-admin-1";

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Cannot deactivate super admin" }),
    });

    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          staffId: superAdminId,
          isActive: false,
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

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: "Not found" }),
    });

    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      try {
        await result.current.mutateAsync({
          staffId: fakeId,
          isActive: true,
        });
      } catch (e) {
        // Error expected
      }
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });

  it("should invalidate cache after toggle", async () => {
    const staffId = "staff-1";
    const toggledStaff: User = {
      id: staffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Test Staff",
      phone: "+91 9876543210",
      is_active: false,
    };

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: toggledStaff }),
    });

    const queryClient = new QueryClient();
    const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");

    // eslint-disable-next-line react/display-name
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const testStaffId = "staff-1";
    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper,
    });

    await act(async () => {
      await result.current.mutateAsync({
        staffId: testStaffId,
        isActive: false,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    // Cache should be invalidated
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["staff"] });
    expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["staff-member"] });
  });

  it("should verify is_active field updates correctly", async () => {
    const testStaffId = "staff-1";
    const activatedStaff: User = {
      id: testStaffId,
      username: "staff1",
      role: "staff",
      branch_id: "branch-1",
      full_name: "Test Staff",
      phone: "+91 9876543210",
      is_active: true,
    };

    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: activatedStaff }),
    });

    const { result } = renderHook(() => useToggleStaffActive(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({
        staffId: testStaffId,
        isActive: true,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
      expect(result.current.data?.is_active).toBe(true);
    });
  });
});

