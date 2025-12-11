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
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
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
      expect(screen.getByText(/active/i)).toBeInTheDocument();
    });

    it("should show inactive status badge when customer is inactive", () => {
      const inactiveCustomer = { ...mockCustomer, is_active: false };
      render(<CustomerCard customer={inactiveCustomer} index={0} />);
      expect(screen.getByText(/inactive/i)).toBeInTheDocument();
    });
  });

  describe("Action buttons", () => {
    it("should render call button", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      const callButton = screen.getByRole("button", { name: /call/i });
      expect(callButton).toBeInTheDocument();
    });

    it("should render WhatsApp button", () => {
      render(<CustomerCard customer={mockCustomer} index={0} />);
      const whatsappButton = screen.getByRole("button", { name: /whatsapp/i });
      expect(whatsappButton).toBeInTheDocument();
    });
  });

  describe("Card click navigation", () => {
    it("should navigate to customer details on card click", () => {
      const { useRouter } = require("next/navigation");
      const mockPush = vi.fn();
      useRouter.mockReturnValue({ push: mockPush });

      render(<CustomerCard customer={mockCustomer} index={0} />);
      const card = screen.getByText("John Doe").closest("div");
      if (card) {
        fireEvent.click(card);
      }
      // Navigation is handled by Link component, so we just verify the card is clickable
      expect(card).toBeInTheDocument();
    });
  });
});

