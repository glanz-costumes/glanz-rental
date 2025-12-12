/**
 * Tests for lib/hooks/use-customer-form.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useCustomerForm } from "@/lib/hooks/use-customer-form";
import type { Customer } from "@/lib/types";

// Mock logger
vi.mock("@/lib/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
  },
}));

describe("useCustomerForm", () => {
  const mockOnSubmit = vi.fn();
  const mockOnSuccess = vi.fn();
  const mockOnError = vi.fn();

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Form state management", () => {
    it("should initialize with default values in create mode", () => {
      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "create",
            onSubmit: mockOnSubmit,
          }),
        { wrapper }
      );

      const values = result.current.getValues();
      expect(values.name).toBe("");
      expect(values.phone).toBe("");
      expect(values.email).toBe("");
    });

    it("should initialize with initial data in edit mode", () => {
      const initialData: Customer = {
        id: "customer-1",
        name: "John Doe",
        phone: "1234567890",
        email: "john@example.com",
        address: "123 Main St",
      } as Customer;

      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "edit",
            initialData,
            onSubmit: mockOnSubmit,
          }),
        { wrapper }
      );

      const values = result.current.getValues();
      expect(values.name).toBe(initialData.name);
      expect(values.phone).toBe(initialData.phone);
    });

    it("should reset form to initial values", () => {
      const initialData: Customer = {
        id: "customer-1",
        name: "John Doe",
        phone: "1234567890",
      } as Customer;

      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "edit",
            initialData,
            onSubmit: mockOnSubmit,
          }),
        { wrapper }
      );

      act(() => {
        result.current.setValue("name", "Changed Name");
      });

      act(() => {
        result.current.resetForm();
      });

      const values = result.current.getValues();
      expect(values.name).toBe(initialData.name);
    });
  });

  describe("Form validation", () => {
    it("should validate required fields", async () => {
      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "create",
            onSubmit: mockOnSubmit,
          }),
        { wrapper }
      );

      act(() => {
        result.current.handleSubmit();
      });

      await waitFor(() => {
        const errors = result.current.formState.errors;
        expect(errors.name || errors.phone).toBeDefined();
      }, { timeout: 3000 });
    });

    it("should validate phone format", async () => {
      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "create",
            onSubmit: mockOnSubmit,
          }),
        { wrapper }
      );

      act(() => {
        result.current.setValue("name", "John Doe");
        result.current.setValue("phone", "123"); // Too short
        result.current.trigger();
      });

      await waitFor(() => {
        expect(result.current.formState.errors.phone).toBeDefined();
      }, { timeout: 3000 });
    });
  });

  describe("Form submission", () => {
    it("should call onSubmit with valid data", { timeout: 15000 }, async () => {
      mockOnSubmit.mockResolvedValue(undefined);

      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "create",
            onSubmit: mockOnSubmit,
            onSuccess: mockOnSuccess,
          }),
        { wrapper }
      );

      act(() => {
        result.current.setValue("name", "John Doe");
        result.current.setValue("phone", "1234567890");
        result.current.trigger();
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      act(() => {
        result.current.handleSubmit();
      });

      await waitFor(() => {
        expect(mockOnSubmit).toHaveBeenCalled();
      }, { timeout: 5000 });
    });

    it("should call onError when submission fails", async () => {
      const error = new Error("Submission failed");
      mockOnSubmit.mockRejectedValue(error);

      const { result } = renderHook(
        () =>
          useCustomerForm({
            mode: "create",
            onSubmit: mockOnSubmit,
            onError: mockOnError,
          }),
        { wrapper }
      );

      await act(async () => {
        result.current.setValue("name", "John Doe");
        result.current.setValue("phone", "1234567890");
        await result.current.trigger();
      });

      await waitFor(() => {
        const errors = result.current.formState.errors;
        expect(Object.keys(errors).length).toBe(0);
      }, { timeout: 5000 });

      await act(async () => {
        try {
          const submitHandler = result.current.handleSubmit;
          await submitHandler();
        } catch (e) {
          // Error is expected and should be handled by onError callback
        }
      });

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      }, { timeout: 10000 });
    });
  });
});
