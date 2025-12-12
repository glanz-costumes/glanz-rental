/**
 * Tests for lib/queries/customers.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useCustomers,
  useCustomer,
  useCustomerOrders,
  useCreateCustomer,
  useUpdateCustomer,
  useToggleCustomerActive,
} from "@/lib/queries/customers";
import type { Customer, Order } from "@/lib/types";

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(() => ({
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
  })),
}));

// Mock realtime subscription
vi.mock("@/lib/hooks/use-realtime-subscription", () => ({
  useRealtimeSubscription: vi.fn(),
}));

// Mock domain functions
vi.mock("@/domain/customers", () => ({
  calculateCustomerDues: vi.fn((orders) => {
    const duesMap = new Map<string, number>();
    if (orders && orders.length > 0) {
      orders.forEach((order: { customer_id: string; total_amount: number }) => {
        duesMap.set(order.customer_id, (duesMap.get(order.customer_id) || 0) + order.total_amount);
      });
    }
    return duesMap;
  }),
}));

describe("useCustomers", () => {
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
    queryClient.clear();
    vi.clearAllMocks();
  });

  it("should fetch customers successfully", async () => {
    const mockCustomers: Customer[] = [
      {
        id: "customer-1",
        name: "John Doe",
        phone: "1234567890",
      } as Customer,
    ];

    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        data: mockCustomers,
        error: null,
        count: 1,
      }),
    });

    const { result } = renderHook(() => useCustomers(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });
  });

  it("should handle search query", async () => {
    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        data: [],
        error: null,
        count: 0,
      }),
    });

    const { result } = renderHook(() => useCustomers("John"), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    }, { timeout: 5000 });
  });
});

describe("useCustomer", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient.clear();
    vi.clearAllMocks();
  });

  it("should fetch single customer", { timeout: 15000 }, async () => {
    const mockCustomer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;

    // The hook calls createClient() internally, so we need to mock it at the module level
    // or ensure the mock is set up before the hook is called
    const { createClient } = await import("@/lib/supabase/client");
    
    // Create a chainable mock object that matches the Supabase query builder pattern
    const mockSingle = vi.fn().mockResolvedValue({
      data: mockCustomer,
      error: null,
    });
    
    const chainMock = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: mockSingle,
    };
    
    // Mock createClient to return our custom mock
    const mockSupabase = {
      from: vi.fn(() => chainMock),
    };
    (createClient as ReturnType<typeof vi.fn>).mockReturnValue(mockSupabase);

    const { result } = renderHook(() => useCustomer("customer-1"), { wrapper });

    // Wait for React Query to execute the query
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
      expect(result.current.data).toBeDefined();
    }, { timeout: 10000 });
    
    // Verify the query was executed and data is correct
    expect(mockSupabase.from).toHaveBeenCalledWith("customers");
    expect(chainMock.select).toHaveBeenCalledWith("*");
    expect(chainMock.eq).toHaveBeenCalledWith("id", "customer-1");
    expect(mockSingle).toHaveBeenCalled();
    expect(result.current.data).toEqual(mockCustomer);
  });
});

describe("useCreateCustomer", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient.clear();
    vi.clearAllMocks();
  });

  it("should create customer successfully", async () => {
    const newCustomer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;

    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    const mockSingle = vi.fn().mockResolvedValue({
      data: newCustomer,
      error: null,
    });
    
    const mockSelect = vi.fn().mockReturnThis();
    const mockInsert = vi.fn().mockReturnThis();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      insert: mockInsert,
      select: mockSelect,
      single: mockSingle,
    });

    const { result } = renderHook(() => useCreateCustomer(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        name: "John Doe",
        phone: "1234567890",
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });
  });
});

describe("useUpdateCustomer", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient.clear();
    vi.clearAllMocks();
  });

  it("should update customer successfully", async () => {
    const updatedCustomer: Customer = {
      id: "customer-1",
      name: "John Doe Updated",
      phone: "1234567890",
    } as Customer;

    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    const mockSingle = vi.fn().mockResolvedValue({
      data: updatedCustomer,
      error: null,
    });
    
    const mockSelect = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockReturnThis();
    const mockUpdate = vi.fn().mockReturnThis();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      update: mockUpdate,
      eq: mockEq,
      select: mockSelect,
      single: mockSingle,
    });

    const { result } = renderHook(() => useUpdateCustomer(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        customerId: "customer-1",
        updates: { name: "John Doe Updated" },
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });
  });
});

describe("useToggleCustomerActive", () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
    },
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  beforeEach(() => {
    queryClient.clear();
    vi.clearAllMocks();
  });

  it("should toggle customer active status", async () => {
    const updatedCustomer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
      is_active: false,
    } as Customer;

    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    const mockSingle = vi.fn().mockResolvedValue({
      data: updatedCustomer,
      error: null,
    });
    
    const mockSelect = vi.fn().mockReturnThis();
    const mockEq = vi.fn().mockReturnThis();
    const mockUpdate = vi.fn().mockReturnThis();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      update: mockUpdate,
      eq: mockEq,
      select: mockSelect,
      single: mockSingle,
    });

    const { result } = renderHook(() => useToggleCustomerActive(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        customerId: "customer-1",
        isActive: false,
      });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });
  });
});

