/**
 * API Route Tests: POST /api/staff/delete
 * Tests staff deletion endpoint
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getTestSupabaseAdmin, createTestUser, cleanupTestData, isServerAvailable } from "@/__tests__/helpers/test-db";

describe("POST /api/staff/delete", () => {
  let baseUrl: string;
  let testBranchId: string | null = null;
  let createdStaffIds: string[] = [];
  let serverAvailable: boolean = false;

  beforeAll(async () => {
    baseUrl = process.env.TEST_API_URL || "http://localhost:3000";

    // Check if server is available
    serverAvailable = await isServerAvailable(baseUrl);

    // Create test branch
    const supabase = getTestSupabaseAdmin();
    const { data: branch } = await supabase
      .from("branches")
      .insert({
        name: `Test Branch ${Date.now()}`,
        address: "Test Address",
      })
      .select()
      .single();
    testBranchId = branch.id;
  });

  afterAll(async () => {
    await cleanupTestData({
      staffIds: createdStaffIds,
      branchIds: testBranchId ? [testBranchId] : undefined,
    });
  });

  it.skipIf(!serverAvailable)("should delete staff member successfully", async () => {

    // Create a test staff member
    const testUser = await createTestUser(
      `delete-test-${Date.now()}@example.com`,
      "TestPassword123!",
      "staff",
      testBranchId || undefined
    );
    createdStaffIds.push(testUser.id);

    const response = await fetch(`${baseUrl}/api/staff/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: testUser.id,
      }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    // New API format: { data: { success: true, deleted: true }, requestId, timestamp }
    expect(data.data).toBeDefined();
    expect(data.data.success).toBe(true);

    // Verify staff is deleted
    const supabase = getTestSupabaseAdmin();
    const { data: profile } = await supabase
      .from("profiles")
      .select()
      .eq("id", testUser.id)
      .single();

    expect(profile).toBeNull();
  });

  it.skipIf(!serverAvailable)("should reject missing staffId", async () => {

    const response = await fetch(`${baseUrl}/api/staff/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBeDefined();
    expect(data.code).toBe("VALIDATION_ERROR");
    expect(data.error.toLowerCase()).toMatch(/required|validation|invalid/);
  });

  it.skipIf(!serverAvailable)("should prevent deletion of staff with orders", async () => {

    const supabase = getTestSupabaseAdmin();

    // Create staff member
    const testUser = await createTestUser(
      `staff-with-orders-${Date.now()}@example.com`,
      "TestPassword123!",
      "staff",
      testBranchId || undefined
    );
    createdStaffIds.push(testUser.id);

    // Create a test customer
    const { data: customer } = await supabase
      .from("customers")
      .insert({
        name: "Test Customer",
        phone: `+91${Date.now()}`,
        branch_id: testBranchId,
      })
      .select()
      .single();

    // Create an order for this staff member
    const startDate = new Date();
    const endDate = new Date(Date.now() + 86400000);
    
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_id: customer.id,
        branch_id: testBranchId,
        staff_id: testUser.id,
        invoice_number: `TEST-${Date.now()}`,
        status: "active",
        total_amount: 1000,
        subtotal: 950,
        gst_amount: 50,
        start_date: startDate.toISOString().split("T")[0],
        end_date: endDate.toISOString().split("T")[0],
        start_datetime: startDate.toISOString(),
        end_datetime: endDate.toISOString(),
      })
      .select()
      .single();

    if (orderError || !order) {
      throw new Error(`Failed to create test order: ${orderError?.message}`);
    }

    // Try to delete staff (should fail if orders exist)
    const response = await fetch(`${baseUrl}/api/staff/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: testUser.id,
      }),
    });

    // Should return 400 with error about existing orders
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toBeDefined();
    expect(data.error.toLowerCase()).toMatch(/order|existing|cannot delete/);

    // Cleanup order
    await supabase.from("orders").delete().eq("id", order.id);
    await supabase.from("customers").delete().eq("id", customer.id);
  });

  it.skipIf(!serverAvailable)("should handle non-existent staff ID gracefully", async () => {

    const response = await fetch(`${baseUrl}/api/staff/delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: "00000000-0000-0000-0000-000000000000",
      }),
    });

    // Should return 404 for not found
    expect([404, 400]).toContain(response.status);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });
});

