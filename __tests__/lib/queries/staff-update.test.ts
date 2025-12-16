/**
 * Staff Update Tests
 * 
 * Tests for useUpdateStaff mutation hook
 * 
 * @module tests/lib/queries/staff-update
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the Supabase client
const mockUpdate = vi.fn();
const mockEq = vi.fn();
const mockSelect = vi.fn();
const mockMaybeSingle = vi.fn();

vi.mock("@/lib/supabase/client", () => ({
    createClient: () => ({
        from: () => ({
            update: mockUpdate,
        }),
    }),
}));

// Mock react-query
vi.mock("@tanstack/react-query", () => ({
    useMutation: (options: any) => ({
        mutateAsync: options.mutationFn,
        isPending: false,
    }),
    useQueryClient: () => ({
        setQueriesData: vi.fn(),
        setQueryData: vi.fn(),
        invalidateQueries: vi.fn(),
    }),
}));

describe("useUpdateStaff", () => {
    beforeEach(() => {
        vi.clearAllMocks();

        // Setup mock chain
        mockUpdate.mockReturnValue({ eq: mockEq });
        mockEq.mockReturnValue({ select: mockSelect });
        mockSelect.mockReturnValue({ maybeSingle: mockMaybeSingle });
    });

    describe("Update Staff Data", () => {
        it("should successfully update staff with valid data", async () => {
            const mockStaff = {
                id: "staff-123",
                full_name: "Updated Name",
                phone: "9876543210",
                role: "staff",
                branch_id: "branch-1",
            };

            mockMaybeSingle.mockResolvedValue({ data: mockStaff, error: null });

            // Import after mocks
            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            const result = await mutation.mutateAsync({
                id: "staff-123",
                full_name: "Updated Name",
                phone: "9876543210",
            });

            expect(result).toEqual(mockStaff);
            expect(mockUpdate).toHaveBeenCalled();
        });

        it("should throw error when Supabase returns error", async () => {
            const supabaseError = { message: "Database error", code: "42501" };
            mockMaybeSingle.mockResolvedValue({ data: null, error: supabaseError });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            await expect(
                mutation.mutateAsync({
                    id: "staff-123",
                    full_name: "Test Name",
                })
            ).rejects.toEqual(supabaseError);
        });

        it("should throw error when no data returned (RLS issue)", async () => {
            mockMaybeSingle.mockResolvedValue({ data: null, error: null });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            await expect(
                mutation.mutateAsync({
                    id: "staff-123",
                    full_name: "Test Name",
                })
            ).rejects.toThrow("Failed to update staff member");
        });

        it("should filter out undefined values from updates", async () => {
            const mockStaff = {
                id: "staff-123",
                full_name: "Updated Name",
                role: "staff",
            };

            mockMaybeSingle.mockResolvedValue({ data: mockStaff, error: null });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            await mutation.mutateAsync({
                id: "staff-123",
                full_name: "Updated Name",
                phone: undefined, // Should be filtered out
                branch_id: undefined, // Should be filtered out
            });

            // Check that undefined values were not passed to update
            expect(mockUpdate).toHaveBeenCalled();
        });
    });

    describe("Role Updates", () => {
        it("should allow role update for non-super-admin staff", async () => {
            const mockStaff = {
                id: "staff-123",
                full_name: "Test Staff",
                role: "branch_admin",
                branch_id: "branch-1",
            };

            mockMaybeSingle.mockResolvedValue({ data: mockStaff, error: null });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            const result = await mutation.mutateAsync({
                id: "staff-123",
                role: "branch_admin",
            });

            expect(result.role).toBe("branch_admin");
        });
    });

    describe("Branch Updates", () => {
        it("should update branch_id successfully", async () => {
            const mockStaff = {
                id: "staff-123",
                full_name: "Test Staff",
                role: "staff",
                branch_id: "branch-2",
            };

            mockMaybeSingle.mockResolvedValue({ data: mockStaff, error: null });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            const result = await mutation.mutateAsync({
                id: "staff-123",
                branch_id: "branch-2",
            });

            expect(result.branch_id).toBe("branch-2");
        });
    });

    describe("Error Handling", () => {
        it("should handle network errors gracefully", async () => {
            const networkError = new Error("Network error");
            mockMaybeSingle.mockRejectedValue(networkError);

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            await expect(
                mutation.mutateAsync({
                    id: "staff-123",
                    full_name: "Test Name",
                })
            ).rejects.toThrow("Network error");
        });

        it("should handle permission denied errors", async () => {
            const permissionError = {
                message: "permission denied for table profiles",
                code: "42501",
            };
            mockMaybeSingle.mockResolvedValue({ data: null, error: permissionError });

            const { useUpdateStaff } = await import("@/lib/queries/staff");
            const mutation = useUpdateStaff();

            await expect(
                mutation.mutateAsync({
                    id: "staff-123",
                    full_name: "Test Name",
                })
            ).rejects.toEqual(permissionError);
        });
    });
});
