/**
 * Order Actions Component Tests - Delete Functionality
 * 
 * Tests for delete button visibility and behavior in OrderActions component
 * 
 * @module tests/components/orders/order-actions-delete
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Order } from "@/lib/types";

// Mock the user store
const mockUser = vi.fn();
vi.mock("@/lib/stores/useUserStore", () => ({
    useUserStore: () => ({ user: mockUser() }),
}));

// Mock canDeleteOrder to control visibility
vi.mock("@/domain/orders", async () => {
    const actual = await vi.importActual("@/domain/orders");
    return {
        ...actual,
        canDeleteOrder: (order: Order, role: string) => {
            const deletableStatuses = ["completed", "flagged", "partially_returned", "cancelled"];
            return role === "super_admin" && deletableStatuses.includes(order.status);
        },
        getOrderCategory: (order: Order) => {
            if (order.status === "completed") return "returned";
            if (order.status === "cancelled") return "cancelled";
            if (order.status === "scheduled") return "scheduled";
            return "ongoing";
        },
    };
});

// Helper to create mock order
const createMockOrder = (status: string): Order => ({
    id: "test-order-123",
    branch_id: "branch-1",
    staff_id: "staff-1",
    customer_id: "customer-1",
    invoice_number: "INV-001",
    start_date: "2024-01-01",
    end_date: "2024-01-05",
    status: status as Order["status"],
    total_amount: 1000,
    created_at: "2024-01-01T00:00:00Z",
});

// Import component after mocks
import { OrderActions } from "@/components/orders/order-actions";

describe("OrderActions - Delete Button", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("Visibility for Super Admin", () => {
        beforeEach(() => {
            mockUser.mockReturnValue({ role: "super_admin", branch_id: "branch-1" });
        });

        it("should show delete button for completed order when user is super admin", () => {
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            // Find button with red text color (delete button styling)
            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).toBeInTheDocument();
        });

        it("should show delete button for flagged order when user is super admin", () => {
            const order = createMockOrder("flagged");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).toBeInTheDocument();
        });

        it("should NOT show delete button for active order even for super admin", () => {
            const order = createMockOrder("active");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });

        it("should NOT show delete button for scheduled order even for super admin", () => {
            const order = createMockOrder("scheduled");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });
    });

    describe("Visibility for Non-Super Admin", () => {
        it("should NOT show delete button for branch admin on completed order", () => {
            mockUser.mockReturnValue({ role: "branch_admin", branch_id: "branch-1" });
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });

        it("should NOT show delete button for staff on completed order", () => {
            mockUser.mockReturnValue({ role: "staff", branch_id: "branch-1" });
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });
    });

    describe("Click Behavior", () => {
        beforeEach(() => {
            mockUser.mockReturnValue({ role: "super_admin", branch_id: "branch-1" });
        });

        it("should call onDelete with order ID when delete button is clicked", async () => {
            const user = userEvent.setup();
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).toBeInTheDocument();

            await user.click(deleteButton!);

            expect(onDelete).toHaveBeenCalledWith(order.id);
            expect(onDelete).toHaveBeenCalledTimes(1);
        });

        it("should not show delete button when onDelete prop is not provided", () => {
            const order = createMockOrder("completed");

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                // onDelete not provided
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });
    });

    describe("Edge Cases", () => {
        it("should handle null user gracefully", () => {
            mockUser.mockReturnValue(null);
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            // Should not throw error
            expect(() => {
                render(
                    <OrderActions
                        order={order}
                        canCancel={false}
                        onDelete={onDelete}
                    />
                );
            }).not.toThrow();
        });

        it("should handle undefined role gracefully", () => {
            mockUser.mockReturnValue({ branch_id: "branch-1" }); // No role
            const order = createMockOrder("completed");
            const onDelete = vi.fn();

            const { container } = render(
                <OrderActions
                    order={order}
                    canCancel={false}
                    onDelete={onDelete}
                />
            );

            const deleteButton = container.querySelector('button.text-red-500');
            expect(deleteButton).not.toBeInTheDocument();
        });
    });
});
