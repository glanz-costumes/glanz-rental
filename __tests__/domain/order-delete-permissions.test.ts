/**
 * Delete Order Permission Tests
 * 
 * Tests for canDeleteOrder function in domain/orders/order-permissions.ts
 * 
 * @module tests/domain/order-delete-permissions
 */

import { describe, it, expect } from "vitest";
import { canDeleteOrder } from "@/domain/orders/order-permissions";
import type { Order } from "@/lib/types";

// Helper to create mock order with minimal required fields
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

describe("canDeleteOrder", () => {
    describe("Super Admin Permissions", () => {
        it("should allow super admin to delete completed order", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, "super_admin")).toBe(true);
        });

        it("should allow super admin to delete flagged order", () => {
            const order = createMockOrder("flagged");
            expect(canDeleteOrder(order, "super_admin")).toBe(true);
        });

        it("should allow super admin to delete partially_returned order", () => {
            const order = createMockOrder("partially_returned");
            expect(canDeleteOrder(order, "super_admin")).toBe(true);
        });

        it("should NOT allow super admin to delete active order", () => {
            const order = createMockOrder("active");
            expect(canDeleteOrder(order, "super_admin")).toBe(false);
        });

        it("should NOT allow super admin to delete scheduled order", () => {
            const order = createMockOrder("scheduled");
            expect(canDeleteOrder(order, "super_admin")).toBe(false);
        });

        it("should NOT allow super admin to delete pending_return order", () => {
            const order = createMockOrder("pending_return");
            expect(canDeleteOrder(order, "super_admin")).toBe(false);
        });

        it("should NOT allow super admin to delete cancelled order", () => {
            const order = createMockOrder("cancelled");
            expect(canDeleteOrder(order, "super_admin")).toBe(false);
        });
    });

    describe("Branch Admin Permissions", () => {
        it("should NOT allow branch admin to delete completed order", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, "branch_admin")).toBe(false);
        });

        it("should NOT allow branch admin to delete flagged order", () => {
            const order = createMockOrder("flagged");
            expect(canDeleteOrder(order, "branch_admin")).toBe(false);
        });

        it("should NOT allow branch admin to delete any order status", () => {
            const statuses = ["completed", "flagged", "partially_returned", "active", "scheduled"];
            statuses.forEach(status => {
                const order = createMockOrder(status);
                expect(canDeleteOrder(order, "branch_admin")).toBe(false);
            });
        });
    });

    describe("Staff Permissions", () => {
        it("should NOT allow staff to delete completed order", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, "staff")).toBe(false);
        });

        it("should NOT allow staff to delete any order", () => {
            const statuses = ["completed", "flagged", "partially_returned", "active", "scheduled"];
            statuses.forEach(status => {
                const order = createMockOrder(status);
                expect(canDeleteOrder(order, "staff")).toBe(false);
            });
        });
    });

    describe("Edge Cases", () => {
        it("should return false for empty role", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, "")).toBe(false);
        });

        it("should return false for undefined role", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, undefined as unknown as string)).toBe(false);
        });

        it("should return false for invalid role", () => {
            const order = createMockOrder("completed");
            expect(canDeleteOrder(order, "invalid_role")).toBe(false);
        });

        it("should handle order with all statuses correctly", () => {
            const deletableStatuses = ["completed", "flagged", "partially_returned"];
            const nonDeletableStatuses = ["active", "scheduled", "pending_return", "cancelled"];

            deletableStatuses.forEach(status => {
                const order = createMockOrder(status);
                expect(canDeleteOrder(order, "super_admin")).toBe(true);
            });

            nonDeletableStatuses.forEach(status => {
                const order = createMockOrder(status);
                expect(canDeleteOrder(order, "super_admin")).toBe(false);
            });
        });
    });
});
