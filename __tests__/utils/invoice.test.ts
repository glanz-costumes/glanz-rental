/**
 * Tests for lib/utils/invoice.ts
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generateInvoiceNumber } from "@/lib/utils/invoice";
import { createClient } from "@/lib/supabase/client";

// Mock Supabase client
vi.mock("@/lib/supabase/client", () => ({
  createClient: vi.fn(),
}));

describe("generateInvoiceNumber", () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.useFakeTimers();
    
    // Create chainable mock
    const createChain = () => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(),
    });

    mockSupabase = {
      from: vi.fn().mockReturnValue(createChain()),
    };
    
    (createClient as any).mockReturnValue(mockSupabase);
    
    // Mock crypto.randomUUID using vi.stubGlobal
    vi.stubGlobal("crypto", {
      randomUUID: vi.fn(() => "12345678-1234-1234-1234-123456789abc"),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });


  it("should generate unique invoice number on first attempt", async () => {
    const chain = mockSupabase.from("orders");
    chain.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    const result = await generateInvoiceNumber();
    
    expect(result).toMatch(/^GLAORD-\d{8}-\d{4}$/);
    expect(mockSupabase.from).toHaveBeenCalledWith("orders");
  });

  it("should retry when invoice number exists", async () => {
    const chain1 = mockSupabase.from("orders");
    const chain2 = mockSupabase.from("orders");
    
    // First attempt: invoice exists
    chain1.maybeSingle.mockResolvedValueOnce({
      data: { invoice_number: "GLAORD-20241210-0001" },
      error: null,
    });
    
    // Second attempt: unique
    chain2.maybeSingle.mockResolvedValueOnce({
      data: null,
      error: null,
    });

    // Mock setTimeout for exponential backoff
    const promise = generateInvoiceNumber();
    
    // Fast-forward past retry delay
    await vi.advanceTimersByTimeAsync(100);
    
    const result = await promise;
    
    expect(result).toMatch(/^GLAORD-\d{8}-\d{4}$/);
  });

  it("should handle PGRST116 error code as available", async () => {
    const chain = mockSupabase.from("orders");
    chain.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: "PGRST116", message: "No rows returned" },
    });

    const result = await generateInvoiceNumber();
    
    expect(result).toMatch(/^GLAORD-\d{8}-\d{4}$/);
  });

  it("should throw error for other database errors", async () => {
    const chain = mockSupabase.from("orders");
    chain.maybeSingle.mockResolvedValue({
      data: null,
      error: { code: "PGRST301", message: "Permission denied" },
    });

    await expect(generateInvoiceNumber()).rejects.toThrow("Database error");
  });

  it("should use fallback when all retries fail", async () => {
    // All attempts return existing invoice
    const chain1 = mockSupabase.from("orders");
    chain1.maybeSingle.mockResolvedValue({
      data: { invoice_number: "GLAORD-20241210-0001" },
      error: null,
    });
    
    const chain2 = mockSupabase.from("orders");
    chain2.maybeSingle.mockResolvedValue({
      data: { invoice_number: "GLAORD-20241210-0001" },
      error: null,
    });
    
    const chain3 = mockSupabase.from("orders");
    chain3.maybeSingle.mockResolvedValue({
      data: null, // Fallback check passes
      error: null,
    });

    const promise = generateInvoiceNumber(2); // Only 2 retries for faster test
    
    // Fast-forward past all retries
    await vi.advanceTimersByTimeAsync(200);
    
    const result = await promise;
    
    // Should use fallback with timestamp
    expect(result).toMatch(/^GLAORD-\d{8}-/);
  });

  it("should use UUID fallback if timestamp fallback also exists", async () => {
    // All attempts return existing invoice
    const chain1 = mockSupabase.from("orders");
    chain1.maybeSingle.mockResolvedValue({
      data: { invoice_number: "GLAORD-20241210-0001" },
      error: null,
    });
    
    const chain2 = mockSupabase.from("orders");
    chain2.maybeSingle.mockResolvedValue({
      data: { invoice_number: "GLAORD-20241210-0001" },
      error: null,
    });
    
    // Fallback check also returns existing
    const chain3 = mockSupabase.from("orders");
    chain3.maybeSingle.mockResolvedValue({
      data: { invoice_number: "GLAORD-20241210-12345678" },
      error: null,
    });

    const promise = generateInvoiceNumber(2);
    
    await vi.advanceTimersByTimeAsync(200);
    
    const result = await promise;
    
    // Should use UUID fallback
    expect(result).toMatch(/^GLAORD-\d{8}-12345678$/);
  });
});

