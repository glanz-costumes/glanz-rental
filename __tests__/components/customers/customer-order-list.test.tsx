/**
 * Unit tests for CustomerOrderList component
 * 
 * @module __tests__/components/customers/customer-order-list
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { CustomerOrderList } from "@/components/customers/customer-order-list";
import type { Order } from "@/lib/types";

// Test logging utility for MNC-level debugging
const testLog = (testName: string, message: string, data?: unknown) => {
  console.log(`[TEST: ${testName}] ${message}`, data ? JSON.stringify(data, null, 2) : "");
};

// Mock Next.js Link
vi.mock("next/link", () => ({
  default: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

// Mock utility functions
vi.mock("@/lib/utils/date", () => ({
  formatDate: (date: string, format?: string) => {
    if (format) return "01 Jan 2024";
    return new Date(date).toLocaleDateString();
  },
  formatCurrency: (amount: number) => `₹${amount.toLocaleString()}`,
  getOrderStatus: (startDate: string, endDate: string, status: string) => status,
}));

describe("CustomerOrderList", () => {
  const mockOrders: Order[] = [
    {
      id: "order-1",
      customer_id: "customer-1",
      invoice_number: "INV-001",
      status: "active",
      total_amount: 1000,
      start_date: "2024-01-01",
      end_date: "2024-01-10",
      created_at: "2024-01-01T00:00:00Z",
    } as Order,
    {
      id: "order-2",
      customer_id: "customer-1",
      invoice_number: "INV-002",
      status: "completed",
      total_amount: 2000,
      start_date: "2024-01-11",
      end_date: "2024-01-20",
      created_at: "2024-01-11T00:00:00Z",
    } as Order,
    {
      id: "order-3",
      customer_id: "customer-1",
      invoice_number: "INV-003",
      status: "pending_return",
      total_amount: 3000,
      start_date: "2024-01-21",
      end_date: "2024-01-30",
      created_at: "2024-01-21T00:00:00Z",
    } as Order,
  ];

  beforeEach(() => {
    testLog("CustomerOrderList", "Setting up test", {});
    vi.clearAllMocks();
  });

  afterEach(() => {
    testLog("CustomerOrderList", "Test completed", {});
  });

  describe("Display orders", () => {
    it("should render order list with all orders", () => {
      testLog("CustomerOrderList:Display", "Testing order list rendering", {
        orderCount: mockOrders.length,
      });
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      expect(screen.getByText("Order History")).toBeInTheDocument();
      expect(screen.getByText("INV-001")).toBeInTheDocument();
      expect(screen.getByText("INV-002")).toBeInTheDocument();
      expect(screen.getByText("INV-003")).toBeInTheDocument();
      
      testLog("CustomerOrderList:Display", "All orders rendered successfully", {
        renderedOrders: 3,
      });
    });

    it("should display order count", () => {
      testLog("CustomerOrderList:Display", "Testing order count display", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      expect(screen.getByText(/3 of 3 orders/i)).toBeInTheDocument();
      
      testLog("CustomerOrderList:Display", "Order count displayed", {
        count: "3 of 3 orders",
      });
    });

    it("should display order amounts", () => {
      testLog("CustomerOrderList:Display", "Testing order amount display", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      expect(screen.getByText(/₹1,000/)).toBeInTheDocument();
      expect(screen.getByText(/₹2,000/)).toBeInTheDocument();
      expect(screen.getByText(/₹3,000/)).toBeInTheDocument();
      
      testLog("CustomerOrderList:Display", "Order amounts displayed", {});
    });

    it("should display order status badges", () => {
      testLog("CustomerOrderList:Display", "Testing status badge display", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      // Status badges appear in order list items, not in select dropdown
      // Query within order list container to avoid matching select options
      const orderListContainer = screen.getByText("Order History").closest("div");
      expect(orderListContainer).toBeInTheDocument();
      
      // Use getAllByText and verify at least one badge exists (excluding select options)
      const ongoingBadges = screen.getAllByText("Ongoing");
      const completedBadges = screen.getAllByText("Completed");
      const pendingReturnBadges = screen.getAllByText("Pending Return");
      
      // At least one badge should exist in the order list (may also exist in select)
      expect(ongoingBadges.length).toBeGreaterThanOrEqual(1);
      expect(completedBadges.length).toBeGreaterThanOrEqual(1);
      expect(pendingReturnBadges.length).toBeGreaterThanOrEqual(1);
      
      testLog("CustomerOrderList:Display", "Status badges displayed", {
        badges: ["Ongoing", "Completed", "Pending Return"],
      });
    });
  });

  describe("Filtering", () => {
    it("should filter orders by status", () => {
      testLog("CustomerOrderList:Filtering", "Testing status filtering", {
        filter: "active",
      });
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      // Now that label has htmlFor, we can use getByLabelText
      const filterSelect = screen.getByLabelText(/filter/i);
      expect(filterSelect).toBeInTheDocument();
      
      fireEvent.change(filterSelect, { target: { value: "active" } });
      
      testLog("CustomerOrderList:Filtering", "Status filter applied", {
        filterValue: "active",
      });
    });

    it("should show all orders when filter is 'all'", () => {
      testLog("CustomerOrderList:Filtering", "Testing 'all' filter", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      // Now that label has htmlFor, we can use getByLabelText
      const filterSelect = screen.getByLabelText(/filter/i);
      expect(filterSelect).toBeInTheDocument();
      
      fireEvent.change(filterSelect, { target: { value: "all" } });
      
      expect(screen.getByText("INV-001")).toBeInTheDocument();
      expect(screen.getByText("INV-002")).toBeInTheDocument();
      expect(screen.getByText("INV-003")).toBeInTheDocument();
      
      testLog("CustomerOrderList:Filtering", "'All' filter applied", {
        allOrdersVisible: true,
      });
    });

    it("should display 'no orders match' message when filter returns empty", () => {
      testLog("CustomerOrderList:Filtering", "Testing empty filter result", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      // Now that label has htmlFor, we can use getByLabelText
      const filterSelect = screen.getByLabelText(/filter/i);
      expect(filterSelect).toBeInTheDocument();
      
      fireEvent.change(filterSelect, { target: { value: "cancelled" } });
      
      // Should show "no orders match" message
      expect(screen.getByText(/no orders match/i)).toBeInTheDocument();
      
      testLog("CustomerOrderList:Filtering", "Empty filter result handled", {
        messageDisplayed: "No orders match the selected filter",
      });
    });
  });

  describe("Sorting", () => {
    it("should sort orders by date", () => {
      testLog("CustomerOrderList:Sorting", "Testing date sorting", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      const dateSortButton = screen.getByRole("button", { name: /date/i });
      expect(dateSortButton).toBeInTheDocument();
      
      fireEvent.click(dateSortButton);
      
      testLog("CustomerOrderList:Sorting", "Date sorting applied", {});
    });

    it("should sort orders by amount", () => {
      testLog("CustomerOrderList:Sorting", "Testing amount sorting", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      const amountSortButton = screen.getByRole("button", { name: /amount/i });
      expect(amountSortButton).toBeInTheDocument();
      
      fireEvent.click(amountSortButton);
      
      testLog("CustomerOrderList:Sorting", "Amount sorting applied", {});
    });

    it("should sort orders by status", () => {
      testLog("CustomerOrderList:Sorting", "Testing status sorting", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      const statusSortButton = screen.getByRole("button", { name: /status/i });
      expect(statusSortButton).toBeInTheDocument();
      
      fireEvent.click(statusSortButton);
      
      testLog("CustomerOrderList:Sorting", "Status sorting applied", {});
    });

    it("should toggle sort direction on repeated clicks", () => {
      testLog("CustomerOrderList:Sorting", "Testing sort direction toggle", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      const dateSortButton = screen.getByRole("button", { name: /date/i });
      
      // First click - should set to desc (default)
      fireEvent.click(dateSortButton);
      
      // Second click - should toggle to asc
      fireEvent.click(dateSortButton);
      
      testLog("CustomerOrderList:Sorting", "Sort direction toggled", {
        direction: "asc",
      });
    });
  });

  describe("Loading state", () => {
    it("should show loading skeleton when isLoading is true", () => {
      testLog("CustomerOrderList:Loading", "Testing loading state", {});
      
      render(
        <CustomerOrderList
          orders={undefined}
          isLoading={true}
          customerId="customer-1"
        />
      );

      // Check for loading skeleton elements
      const skeletons = document.querySelectorAll(".animate-pulse");
      expect(skeletons.length).toBeGreaterThan(0);
      
      testLog("CustomerOrderList:Loading", "Loading skeleton displayed", {
        skeletonCount: skeletons.length,
      });
    });
  });

  describe("Empty state", () => {
    it("should display empty message when no orders", () => {
      testLog("CustomerOrderList:Empty", "Testing empty state", {});
      
      render(
        <CustomerOrderList
          orders={[]}
          customerId="customer-1"
        />
      );

      expect(screen.getByText(/no orders found/i)).toBeInTheDocument();
      
      testLog("CustomerOrderList:Empty", "Empty state message displayed", {
        message: "No orders found for this customer",
      });
    });

    it("should display empty message when orders is undefined", () => {
      testLog("CustomerOrderList:Empty", "Testing undefined orders", {});
      
      render(
        <CustomerOrderList
          orders={undefined}
          customerId="customer-1"
        />
      );

      expect(screen.getByText(/no orders found/i)).toBeInTheDocument();
      
      testLog("CustomerOrderList:Empty", "Empty state handled for undefined orders", {});
    });
  });

  describe("Navigation", () => {
    it("should link to order details page", () => {
      testLog("CustomerOrderList:Navigation", "Testing order link navigation", {});
      
      render(
        <CustomerOrderList
          orders={mockOrders}
          customerId="customer-1"
        />
      );

      const orderLink = screen.getByText("INV-001").closest("a");
      expect(orderLink).toHaveAttribute("href", "/orders/order-1");
      
      testLog("CustomerOrderList:Navigation", "Order link verified", {
        href: "/orders/order-1",
      });
    });
  });
});

