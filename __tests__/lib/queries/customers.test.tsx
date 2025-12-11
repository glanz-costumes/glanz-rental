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

  it("should fetch single customer", async () => {
    const mockCustomer: Customer = {
      id: "customer-1",
      name: "John Doe",
      phone: "1234567890",
    } as Customer;

    const { createClient } = await import("@/lib/supabase/client");
    const mockSupabase = createClient();
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: mockCustomer,
        error: null,
      }),
    });

    const { result } = renderHook(() => useCustomer("customer-1"), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    }, { timeout: 5000 });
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
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: newCustomer,
        error: null,
      }),
    });

    const { result } = renderHook(() => useCreateCustomer(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        name: "John Doe",
        phone: "1234567890",
      });
    });

    expect(result.current.isSuccess).toBe(true);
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
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: updatedCustomer,
        error: null,
      }),
    });

    const { result } = renderHook(() => useUpdateCustomer(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        customerId: "customer-1",
        updates: { name: "John Doe Updated" },
      });
    });

    expect(result.current.isSuccess).toBe(true);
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
    
    (mockSupabase.from as ReturnType<typeof vi.fn>).mockReturnValue({
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({
        data: updatedCustomer,
        error: null,
      }),
    });

    const { result } = renderHook(() => useToggleCustomerActive(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        customerId: "customer-1",
        isActive: false,
      });
    });

    expect(result.current.isSuccess).toBe(true);
  });
});

