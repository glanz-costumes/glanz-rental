/**
 * Unit tests for CustomerCard component
 * 
 * @module __tests__/components/customers/customer-card
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CustomerCard } from "@/components/customers/customer-card";
import type { CustomerWithDues } from "@/lib/queries/customers";

// Mock Next.js router
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock hooks
vi.mock("@/lib/queries/customers", () => ({
  useToggleCustomerActive: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

// Mock React Query
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({
    prefetchQuery: vi.fn(),
  }),
}));

// Mock prefetch utility
vi.mock("@/lib/utils/prefetch", () => ({
  prefetchCustomer: vi.fn(),
}));

// Mock utility functions
vi.mock("@/lib/utils/customer", () => ({
  getProofTypeLabel: vi.fn((type) => {
    const labels: Record<string, string> = {
      aadhar: "Aadhar",
      passport: "Passport",
      voter: "Voter ID",
      others: "Others",
    };
    return labels[type] || null;
  }),
}));

vi.mock("@/lib/utils/date", () => ({
  formatCurrency: (amount: number) => `₹${amount.toLocaleString()}`,
}));

describe("CustomerCard", () => {
  const mockCustomer: CustomerWithDues = {
    id: "customer-1",
    name: "John Doe",
    phone: "1234567890",
    email: "john@example.com",
    address: "123 Main St",
    is_active: true,
    due_amount: 5000,
    id_proof_type: "aadhar",
  } as CustomerWithDues;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPush.mockClear();
  });

  describe("Display customer information", () => {
    it("should display customer name", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      expect(screen.getByText("John Doe")).toBeInTheDocument();
    });

    it("should display phone number", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      expect(screen.getByText("1234567890")).toBeInTheDocument();
    });

    it("should display due amount when customer has dues", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      expect(screen.getByText(/₹5,000/)).toBeInTheDocument();
    });

    it("should display ID proof type label", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      expect(screen.getByText("Aadhar")).toBeInTheDocument();
    });
  });

  describe("Active/Inactive status", () => {
    it("should show active status badge when customer is active", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      // ActiveToggle shows "Yes" when checked, verify the toggle is checked
      const toggle = screen.getByRole("switch", { name: /toggle active status for john doe/i });
      expect(toggle).toBeInTheDocument();
      expect(toggle).toHaveAttribute("data-state", "checked");
    });

    it("should show inactive status badge when customer is inactive", () => {
      const inactiveCustomer = { ...mockCustomer, is_active: false };
      render(<CustomerCard customer={inactiveCustomer} index={0} />);
      // ActiveToggle shows "No" when unchecked, verify the toggle is unchecked
      const toggle = screen.getByRole("switch", { name: /toggle active status for john doe/i });
      expect(toggle).toBeInTheDocument();
      expect(toggle).toHaveAttribute("data-state", "unchecked");
    });
  });

  describe("Action buttons", () => {
    it("should render call button", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      // Call button is an <a> tag with aria-label, use getByLabelText
      const callLink = screen.getByLabelText(/call john doe/i);
      expect(callLink).toBeInTheDocument();
      expect(callLink).toHaveAttribute("href", "tel:1234567890");
    });

    it("should render WhatsApp button", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      // WhatsApp button is an <a> tag with aria-label, use getByLabelText
      const whatsappLink = screen.getByLabelText(/whatsapp john doe/i);
      expect(whatsappLink).toBeInTheDocument();
      expect(whatsappLink).toHaveAttribute("href", expect.stringContaining("wa.me"));
    });
  });

  describe("Card click navigation", () => {
    it("should navigate to customer details on card click", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      const card = screen.getByText("John Doe").closest("div");
      expect(card).toBeInTheDocument();
      
      if (card) {
        fireEvent.click(card);
        // Verify router.push was called with correct path
        expect(mockPush).toHaveBeenCalledWith("/customers/customer-1");
      }
    });
  });
});

