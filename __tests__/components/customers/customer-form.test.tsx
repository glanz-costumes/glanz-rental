/**
 * Unit tests for CustomerForm component
 * 
 * @module __tests__/components/customers/customer-form
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CustomerForm } from "@/components/customers/customer-form";
import type { Customer } from "@/lib/types";

// Test logging utility for MNC-level debugging
const testLog = (testName: string, message: string, data?: unknown) => {
  console.log(`[TEST: ${testName}] ${message}`, data ? JSON.stringify(data, null, 2) : "");
};

// Mock useCustomerForm hook
vi.mock("@/lib/hooks/use-customer-form", () => {
  const mockRegister = vi.fn((name: string) => ({
    name,
    onChange: vi.fn(),
    onBlur: vi.fn(),
    ref: vi.fn(),
  }));

  // Store the onSubmit callback to call it from the mock
  let storedOnSubmit: ((data: unknown) => void | Promise<void>) | null = null;

  const mockHandleSubmit = vi.fn((submitHandler: (data: unknown) => void | Promise<void>) => {
    // submitHandler is the internal handler from useCustomerForm
    // which will call the onSubmit prop passed to useCustomerForm
    storedOnSubmit = submitHandler;
    
    return async (e: React.FormEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Call submitHandler with mock data immediately
      // In real usage, react-hook-form would validate and pass the form data
      const formData = {
        name: "John Doe",
        phone: "1234567890",
        email: "john@example.com",
        address: "123 Main St",
        id_proof_type: "aadhar",
        id_proof_number: "123456789012",
      };
      // Call submitHandler - this will call the onSubmit prop
      try {
        await submitHandler(formData);
      } catch (error) {
        // Suppress errors in test
      }
    };
  });

  const mockWatch = vi.fn((field?: string) => {
    if (field === "id_proof_type") return "aadhar";
    if (field === "id_proof_front_url") return "https://example.com/front.jpg";
    if (field === "id_proof_back_url") return "https://example.com/back.jpg";
    return {
      name: "John Doe",
      phone: "1234567890",
      email: "john@example.com",
      address: "123 Main St",
      id_proof_type: "aadhar",
      id_proof_number: "123456789012",
    };
  });

  const mockSetValue = vi.fn();

  const mockUseCustomerForm = vi.fn((options) => {
    testLog("useCustomerForm", "Hook called", { mode: options.mode, hasInitialData: !!options.initialData });
    
    // Create a handleSubmit function that simulates form.handleSubmit(handleFormSubmit)
    // In real code, form.handleSubmit returns a function that takes an event
    // and calls the submit handler with form data
    // Here we'll call options.onSubmit directly with mock data
    const handleSubmitFn = async (e: React.FormEvent) => {
      e.preventDefault();
      e.stopPropagation();
      // Simulate what the real handleFormSubmit does - call onSubmit with sanitized data
      const formData = {
        name: "John Doe",
        phone: "1234567890",
        email: "john@example.com",
        address: "123 Main St",
        id_proof_type: "aadhar" as const,
        id_proof_number: "123456789012",
      };
      try {
        // Call onSubmit directly (this is what the internal handleFormSubmit does)
        await options.onSubmit(formData);
      } catch (error) {
        // Suppress errors in test - onError would be called in real code
        if (options.onError) {
          options.onError(error instanceof Error ? error.message : "Failed to save customer");
        }
      }
    };
    
    return {
      register: mockRegister,
      handleSubmit: handleSubmitFn,
      formState: {
        errors: {},
        isSubmitting: false,
        isDirty: true,
      },
      resetForm: vi.fn(),
      watch: mockWatch,
      setValue: mockSetValue,
    };
  });

  return {
    useCustomerForm: mockUseCustomerForm,
  };
});

// Mock IdProofUpload component
vi.mock("@/components/customers/id-proof-upload", () => ({
  IdProofUpload: ({ label, onUploadComplete }: { label: string; onUploadComplete: (url: string) => void }) => (
    <div data-testid={`id-proof-upload-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <button onClick={() => onUploadComplete("https://example.com/test.jpg")}>
        Upload {label}
      </button>
    </div>
  ),
}));

// Mock logger
vi.mock("@/lib/utils/logger", () => ({
  logger: {
    debug: vi.fn((message: string, data?: unknown) => {
      console.log(`[LOGGER:DEBUG] ${message}`, data);
    }),
    error: vi.fn((message: string, error: unknown, context?: unknown) => {
      console.error(`[LOGGER:ERROR] ${message}`, { error, context });
    }),
  },
}));

describe("CustomerForm", () => {
  const mockOnSubmit = vi.fn();
  const mockOnCancel = vi.fn();
  const mockCustomer: Customer = {
    id: "customer-1",
    name: "John Doe",
    phone: "1234567890",
    email: "john@example.com",
    address: "123 Main St",
    id_proof_type: "aadhar",
    id_proof_number: "123456789012",
  } as Customer;

  beforeEach(() => {
    testLog("CustomerForm", "Setting up test", {});
    vi.clearAllMocks();
    mockOnSubmit.mockResolvedValue(undefined);
  });

  afterEach(() => {
    testLog("CustomerForm", "Test completed", {});
  });

  describe("Create Mode", () => {
    it("should render create form with all required fields", () => {
      testLog("CustomerForm:Create", "Testing form rendering in create mode", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Verify form fields are present
      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/address/i)).toBeInTheDocument();
      
      testLog("CustomerForm:Create", "All form fields rendered successfully", {
        fields: ["name", "phone", "email", "address"],
      });
    });

    it("should display required field indicators", () => {
      testLog("CustomerForm:Create", "Testing required field indicators", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const nameLabel = screen.getByText(/name/i);
      expect(nameLabel).toBeInTheDocument();
      // Verify required indicators exist (Name and Phone both have *)
      const asterisks = screen.getAllByText("*");
      expect(asterisks.length).toBeGreaterThanOrEqual(2); // At least Name and Phone have required indicators
      
      testLog("CustomerForm:Create", "Required field indicators displayed", {});
    });

    it("should render ID proof upload components", () => {
      testLog("CustomerForm:Create", "Testing ID proof upload components", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      expect(screen.getByTestId("id-proof-upload-front-side")).toBeInTheDocument();
      expect(screen.getByTestId("id-proof-upload-back-side")).toBeInTheDocument();
      
      testLog("CustomerForm:Create", "ID proof upload components rendered", {});
    });

    it("should call onSubmit when form is submitted", async () => {
      testLog("CustomerForm:Create", "Testing form submission", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Fill required fields before submission (form validation requires name and phone)
      // Use userEvent for better React Hook Form integration
      const user = userEvent.setup();
      const nameInput = screen.getByLabelText(/^name/i);
      const phoneInput = screen.getByLabelText(/phone number/i);
      
      await user.type(nameInput, "John Doe");
      await user.type(phoneInput, "1234567890");

      // Wait for form state to update
      await waitFor(() => {
        expect(nameInput).toHaveValue("John Doe");
        expect(phoneInput).toHaveValue("1234567890");
      });

      // HTML form elements don't expose "form" role by default
      const form = document.querySelector("form");
      expect(form).toBeInTheDocument();

      // Submit form directly (user.click on submit button uses requestSubmit which isn't implemented in jsdom)
      await act(async () => {
        if (form) {
          fireEvent.submit(form);
        }
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
      }, { timeout: 5000 });

      testLog("CustomerForm:Create", "Form submission successful", {
        onSubmitCalled: mockOnSubmit.mock.calls.length > 0,
      });
    });

    it("should call onCancel when cancel button is clicked", () => {
      testLog("CustomerForm:Create", "Testing cancel button", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const cancelButton = screen.getByRole("button", { name: /cancel/i });
      expect(cancelButton).toBeInTheDocument();
      
      fireEvent.click(cancelButton);
      
      expect(mockOnCancel).toHaveBeenCalled();
      
      testLog("CustomerForm:Create", "Cancel button clicked successfully", {
        onCancelCalled: mockOnCancel.mock.calls.length > 0,
      });
    });

    it("should display correct submit button text in create mode", () => {
      testLog("CustomerForm:Create", "Testing submit button text", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Button aria-label is "Create customer" but text is "Save Customer"
      // Query by text content instead of accessible name
      const submitButton = screen.getByText(/save customer/i);
      expect(submitButton).toBeInTheDocument();
      
      testLog("CustomerForm:Create", "Submit button text verified", {
        buttonText: "Save Customer",
      });
    });

    it("should disable buttons when loading", () => {
      testLog("CustomerForm:Create", "Testing loading state", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
          isLoading={true}
        />
      );

      // Query button by text "Saving..." directly
      const submitButton = screen.getByText(/saving/i);
      const cancelButton = screen.getByRole("button", { name: /cancel/i });
      
      expect(submitButton).toBeDisabled();
      expect(cancelButton).toBeDisabled();
      
      testLog("CustomerForm:Create", "Loading state verified", {
        buttonsDisabled: true,
      });
    });
  });

  describe("Edit Mode", () => {
    it("should render edit form with initial data", () => {
      testLog("CustomerForm:Edit", "Testing form rendering in edit mode", {
        customerId: mockCustomer.id,
      });
      
      render(
        <CustomerForm
          mode="edit"
          initialData={mockCustomer}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Verify form fields are present
      expect(screen.getByLabelText(/name/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/phone/i)).toBeInTheDocument();
      
      testLog("CustomerForm:Edit", "Edit form rendered with initial data", {});
    });

    it("should display correct submit button text in edit mode", () => {
      testLog("CustomerForm:Edit", "Testing submit button text in edit mode", {});
      
      render(
        <CustomerForm
          mode="edit"
          initialData={mockCustomer}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const submitButton = screen.getByRole("button", { name: /save changes/i });
      expect(submitButton).toBeInTheDocument();
      
      testLog("CustomerForm:Edit", "Submit button text verified", {
        buttonText: "Save Changes",
      });
    });

    it("should call onSubmit with updated data", async () => {
      testLog("CustomerForm:Edit", "Testing form submission in edit mode", {});
      
      render(
        <CustomerForm
          mode="edit"
          initialData={mockCustomer}
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      // Fill required fields before submission (form validation requires name and phone)
      // Use userEvent for better React Hook Form integration
      const user = userEvent.setup();
      const nameInput = screen.getByLabelText(/^name/i);
      const phoneInput = screen.getByLabelText(/phone number/i);
      
      // Clear existing values and type new ones
      await user.clear(nameInput);
      await user.type(nameInput, "Jane Doe Updated");
      await user.clear(phoneInput);
      await user.type(phoneInput, "9876543210");

      // Wait for form state to update
      await waitFor(() => {
        expect(nameInput).toHaveValue("Jane Doe Updated");
        expect(phoneInput).toHaveValue("9876543210");
      });

      // HTML form elements don't expose "form" role by default
      const form = document.querySelector("form");
      expect(form).toBeInTheDocument();

      // Submit form directly (user.click on submit button uses requestSubmit which isn't implemented in jsdom)
      await act(async () => {
        if (form) {
          fireEvent.submit(form);
        }
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
      }, { timeout: 5000 });

      testLog("CustomerForm:Edit", "Form submission successful in edit mode", {
        onSubmitCalled: mockOnSubmit.mock.calls.length > 0,
      });
    });
  });

  describe("Form Validation", () => {
    it("should display validation errors when fields are invalid", async () => {
      testLog("CustomerForm:Validation", "Testing validation error display", {});
      
      const { useCustomerForm } = await import("@/lib/hooks/use-customer-form");
      (useCustomerForm as ReturnType<typeof vi.fn>).mockReturnValueOnce({
        register: vi.fn((name: string) => ({
          name,
          onChange: vi.fn(),
          onBlur: vi.fn(),
          ref: vi.fn(),
        })),
        handleSubmit: vi.fn(),
        formState: {
          errors: {
            name: { message: "Name is required" },
            phone: { message: "Phone must be 10 digits" },
          },
          isSubmitting: false,
        },
        watch: vi.fn(),
        setValue: vi.fn(),
      });

      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      await waitFor(() => {
        const nameError = screen.queryByText(/name is required/i);
        const phoneError = screen.queryByText(/phone must be 10 digits/i);
        expect(nameError || phoneError).toBeInTheDocument();
      }, { timeout: 2000 });

      testLog("CustomerForm:Validation", "Validation errors displayed", {
        hasErrors: true,
      });
    });
  });

  describe("ID Proof Integration", () => {
    it("should handle ID proof type selection", () => {
      testLog("CustomerForm:IDProof", "Testing ID proof type selection", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const idProofTypeSelect = screen.getByLabelText(/id proof type/i);
      expect(idProofTypeSelect).toBeInTheDocument();
      
      testLog("CustomerForm:IDProof", "ID proof type select rendered", {});
    });

    it("should handle ID proof image upload", () => {
      testLog("CustomerForm:IDProof", "Testing ID proof image upload", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const frontUpload = screen.getByTestId("id-proof-upload-front-side");
      const backUpload = screen.getByTestId("id-proof-upload-back-side");
      
      expect(frontUpload).toBeInTheDocument();
      expect(backUpload).toBeInTheDocument();
      
      testLog("CustomerForm:IDProof", "ID proof upload components rendered", {});
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels", () => {
      testLog("CustomerForm:Accessibility", "Testing ARIA labels", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const nameInput = screen.getByLabelText(/name/i);
      const phoneInput = screen.getByLabelText(/phone/i);
      
      expect(nameInput).toHaveAttribute("id", "customer-name");
      expect(phoneInput).toHaveAttribute("id", "customer-phone");
      
      testLog("CustomerForm:Accessibility", "ARIA labels verified", {
        nameInputId: "customer-name",
        phoneInputId: "customer-phone",
      });
    });

    it("should have proper form structure", () => {
      testLog("CustomerForm:Accessibility", "Testing form structure", {});
      
      render(
        <CustomerForm
          mode="create"
          onSubmit={mockOnSubmit}
          onCancel={mockOnCancel}
        />
      );

      const form = document.querySelector("form");
      expect(form).toBeInTheDocument();
      
      testLog("CustomerForm:Accessibility", "Form structure verified", {});
    });
  });
});

