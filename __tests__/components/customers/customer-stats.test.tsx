/**
 * Unit tests for CustomerStats component
 * 
 * @module __tests__/components/customers/customer-stats
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CustomerStats } from "@/components/customers/customer-stats";
import type { Order } from "@/lib/types";

// Mock domain functions
vi.mock("@/domain/customers", () => ({
  calculateCustomerStats: vi.fn((orders) => {
    if (!orders || orders.length === 0) {
      return {
        totalOrders: 0,
        totalSpent: 0,
        activeOrders: 0,
        activeDeposits: 0,
      };
    }
    return {
      totalOrders: orders.length,
      totalSpent: orders.reduce((sum: number, o: Order) => sum + (o.total_amount || 0), 0),
      activeOrders: orders.filter((o: Order) => o.status === "active" || o.status === "pending_return").length,
      activeDeposits: orders.reduce((sum: number, o: Order) => {
        if (o.security_deposit_collected && !o.security_deposit_refunded) {
          return sum + (Number(o.security_deposit_amount) || 0);
        }
        return sum;
      }, 0),
    };
  }),
}));

vi.mock("@/lib/utils/date", () => ({
  formatCurrency: (amount: number) => `₹${amount.toLocaleString()}`,
}));

describe("CustomerStats", () => {
  describe("Display stats", () => {
    it("should display total orders", () => {
      const orders: Order[] = [
        { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
        { id: "2", customer_id: "customer-1", status: "completed", total_amount: 2000 } as Order,
      ];
      render(<CustomerStats orders={orders} />);
      expect(screen.getByText("Total Orders")).toBeInTheDocument();
      expect(screen.getByText("2")).toBeInTheDocument();
    });

    it("should display total spent", () => {
      const orders: Order[] = [
        { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
        { id: "2", customer_id: "customer-1", status: "completed", total_amount: 2000 } as Order,
      ];
      render(<CustomerStats orders={orders} />);
      expect(screen.getByText("Total Spent")).toBeInTheDocument();
      expect(screen.getByText(/₹3,000/)).toBeInTheDocument();
    });

    it("should display active orders", () => {
      const orders: Order[] = [
        { id: "1", customer_id: "customer-1", status: "active", total_amount: 1000 } as Order,
        { id: "2", customer_id: "customer-1", status: "pending_return", total_amount: 2000 } as Order,
      ];
      render(<CustomerStats orders={orders} />);
      expect(screen.getByText("Active Rentals")).toBeInTheDocument();
      const activeRentalsCard = screen.getByText("Active Rentals").closest("div")?.querySelector("p.text-2xl");
      expect(activeRentalsCard).toHaveTextContent("2");
    });

    it("should display active deposits", () => {
      const orders: Order[] = [
        {
          id: "1",
          customer_id: "customer-1",
          status: "active",
          total_amount: 1000,
          security_deposit_collected: true,
          security_deposit_refunded: false,
          security_deposit_amount: "5000",
        } as Order,
      ];
      render(<CustomerStats orders={orders} />);
      expect(screen.getByText("Active Deposits")).toBeInTheDocument();
      expect(screen.getByText(/₹5,000/)).toBeInTheDocument();
    });
  });

  describe("Loading state", () => {
    it("should show loading skeleton when isLoading is true", () => {
      render(<CustomerStats orders={[]} isLoading={true} />);
      // Check for loading skeleton elements
      const skeletons = screen.getAllByRole("generic");
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe("Empty state", () => {
    it("should display zero stats when orders are empty", () => {
      render(<CustomerStats orders={[]} />);
      // Check for specific stat value - Total Orders should show 0
      expect(screen.getByText("Total Orders")).toBeInTheDocument();
      const totalOrders = screen.getByText("Total Orders").closest("div")?.querySelector("p.text-2xl");
      expect(totalOrders).toHaveTextContent("0");
    });

    it("should display zero stats when orders are undefined", () => {
      render(<CustomerStats orders={undefined} />);
      // Check for specific stat value - Total Orders should show 0
      expect(screen.getByText("Total Orders")).toBeInTheDocument();
      const totalOrders = screen.getByText("Total Orders").closest("div")?.querySelector("p.text-2xl");
      expect(totalOrders).toHaveTextContent("0");
    });
  });
});

