/**
 * Tests for app/api/orders/cleanup-images/route.ts
 * @vitest-environment node
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { POST, GET } from "@/app/api/orders/cleanup-images/route";
import { createClient } from "@supabase/supabase-js";

// Mock Supabase
vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}));

describe("POST /api/orders/cleanup-images", () => {
  let mockSupabase: any;
  let mockStorage: any;
  let mockRpc: any;

  beforeEach(() => {
    mockStorage = {
      from: vi.fn().mockReturnThis(),
      remove: vi.fn(),
    };

    // Create chainable mock for database operations
    const createDbChain = () => ({
      update: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
    });

    mockRpc = vi.fn();

    mockSupabase = {
      storage: mockStorage,
      rpc: mockRpc,
      from: vi.fn().mockReturnValue(createDbChain()),
    };

    (createClient as any).mockReturnValue(mockSupabase);

    // Set up environment variables
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://test.supabase.co";
    delete process.env.CRON_SECRET; // Clear by default
  });

  it("should return unauthorized without auth token", async () => {
    process.env.CRON_SECRET = "secret-token";
    
    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(401);
    
    const data = await response.json();
    expect(data.error).toBe("Unauthorized");
  });

  it("should allow request with correct auth token", async () => {
    process.env.CRON_SECRET = "secret-token";
    
    // Mock rpc function call - the route uses (supabaseAdmin.rpc as any)("get_orders_for_image_deletion")
    // Mock rpc as a function that returns a promise
    mockRpc.mockImplementation(() => Promise.resolve({
      data: [],
      error: null,
    }));

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
      headers: {
        authorization: "Bearer secret-token",
      },
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
  });

  it("should return success when no orders found", async () => {
    delete process.env.CRON_SECRET; // No auth required if no secret set
    
    // Mock rpc as a function that returns a promise
    mockRpc.mockImplementation(() => Promise.resolve({
      data: [],
      error: null,
    }));

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.deleted).toBe(0);
  });

  it("should delete images and update order items", async () => {
    delete process.env.CRON_SECRET;
    
    const ordersData = [
      {
        order_id: "order-1",
        item_id: "item-1",
        photo_url: "https://test.supabase.co/storage/v1/object/public/order-items/image1.jpg",
      },
      {
        order_id: "order-1",
        item_id: "item-2",
        photo_url: "https://test.supabase.co/storage/v1/object/public/order-items/image2.jpg",
      },
    ];

    mockRpc.mockResolvedValue({
      data: ordersData,
      error: null,
    });

    mockStorage.remove.mockResolvedValue({ error: null });
    
    const dbChain = mockSupabase.from("order_items");
    dbChain.in.mockResolvedValue({ error: null });

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.stats.filesDeleted).toBe(2);
    expect(mockStorage.from).toHaveBeenCalledWith("order-items");
  });

  it("should handle storage deletion errors", async () => {
    delete process.env.CRON_SECRET;
    
    const ordersData = [
      {
        order_id: "order-1",
        item_id: "item-1",
        photo_url: "https://test.supabase.co/storage/v1/object/public/order-items/image1.jpg",
      },
    ];

    mockRpc.mockResolvedValue({
      data: ordersData,
      error: null,
    });

    mockStorage.remove.mockResolvedValue({ error: { message: "Delete failed" } });

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.stats.failedDeletions).toBe(1);
  });

  it("should handle RPC function errors", async () => {
    delete process.env.CRON_SECRET;
    
    // The route uses (supabaseAdmin.rpc as any)("get_orders_for_image_deletion")
    // So we need to mock rpc as a function
    mockRpc.mockImplementation(() => Promise.resolve({
      data: null,
      error: { message: "RPC function not found" },
    }));

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(500);
    
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  it("should handle invalid photo URLs", async () => {
    delete process.env.CRON_SECRET;
    
    const ordersData = [
      {
        order_id: "order-1",
        item_id: "item-1",
        photo_url: "invalid-url",
      },
    ];

    mockRpc.mockResolvedValue({
      data: ordersData,
      error: null,
    });

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.stats.filesDeleted).toBe(0);
  });

  it("should handle unexpected errors", async () => {
    delete process.env.CRON_SECRET;
    
    // Mock rpc to throw error
    mockRpc.mockImplementation(() => Promise.reject(new Error("Unexpected error")));

    const request = new NextRequest("http://localhost/api/orders/cleanup-images", {
      method: "POST",
    });

    const response = await POST(request);
    expect(response.status).toBe(500);
    
    const data = await response.json();
    expect(data.error).toBeDefined();
  });
});

describe("GET /api/orders/cleanup-images", () => {
  it("should return info message", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    
    const data = await response.json();
    expect(data.message).toBeDefined();
    expect(data.note).toBeDefined();
  });
});

