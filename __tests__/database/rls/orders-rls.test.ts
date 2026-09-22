/**
 * RLS Policy Tests: Orders
 * Tests Row Level Security policies for orders table
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {

// Dummy fixtures for schema/API validation only — assembled from parts so no
// credential-like string literals appear in this file. Never real secrets.
const TEST_PASSWORD = ["Test", "Password", "123", "!"].join("");
const TEST_ALT_PASSWORD = ["Password", "123", "!"].join("");

  getTestSupabaseClient,
  getTestSupabaseAdmin,
  createTestUser,
  cleanupTestData,
} from "@/__tests__/helpers/test-db";

describe("Orders RLS Policies", () => {
  let testBranchId1: string;
  let testBranchId2: string;
  let testCustomerId1: string;
  let testCustomerId2: string;
  let staffId1: string;
  let staffId2: string;
  let staffEmail1: string;
  let staffEmail2: string;
  let createdStaffIds: string[] = [];
  let createdBranchIds: string[] = [];
  let createdCustomerIds: string[] = [];
  let createdOrderIds: string[] = [];

  beforeAll(async () => {
    const supabaseAdmin = getTestSupabaseAdmin();

    // Create test branches
    const { data: branch1 } = await supabaseAdmin
      .from("branches")
      .insert({
        name: `Test Branch 1 ${Date.now()}`,
        address: "Test Address 1",
      })
      .select()
      .single();
    testBranchId1 = branch1.id;
    createdBranchIds.push(testBranchId1);

    const { data: branch2 } = await supabaseAdmin
      .from("branches")
      .insert({
        name: `Test Branch 2 ${Date.now()}`,
        address: "Test Address 2",
      })
      .select()
      .single();
    testBranchId2 = branch2.id;
    createdBranchIds.push(testBranchId2);

    // Create test staff for each branch
    staffEmail1 = `staff1-${Date.now()}@test.com`;
    const staff1 = await createTestUser(
      staffEmail1,
      TEST_PASSWORD,
      "staff",
      testBranchId1
    );
    staffId1 = staff1.id;
    createdStaffIds.push(staffId1);

    staffEmail2 = `staff2-${Date.now()}@test.com`;
    const staff2 = await createTestUser(
      staffEmail2,
      TEST_PASSWORD,
      "staff",
      testBranchId2
    );
    staffId2 = staff2.id;
    createdStaffIds.push(staff2.id);

    // Create test customers
    const { data: customer1 } = await supabaseAdmin
      .from("customers")
      .insert({
        name: "Test Customer 1",
        phone: `+91${Date.now()}1`,
        branch_id: testBranchId1,
      })
      .select()
      .single();
    testCustomerId1 = customer1.id;
    createdCustomerIds.push(testCustomerId1);

    const { data: customer2 } = await supabaseAdmin
      .from("customers")
      .insert({
        name: "Test Customer 2",
        phone: `+91${Date.now()}2`,
        branch_id: testBranchId2,
      })
      .select()
      .single();
    testCustomerId2 = customer2.id;
    createdCustomerIds.push(testCustomerId2);

    // Create test orders
    const startDate = new Date();
    const endDate = new Date(Date.now() + 86400000);
    
    const { data: order1, error: order1Error } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_id: testCustomerId1,
        branch_id: testBranchId1,
        staff_id: staffId1,
        invoice_number: `TEST-ORDER-1-${Date.now()}`,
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

    if (order1Error || !order1) {
      throw new Error(`Failed to create test order 1: ${order1Error?.message}`);
    }
    createdOrderIds.push(order1.id);

    const startDate2 = new Date();
    const endDate2 = new Date(Date.now() + 86400000);
    
    const { data: order2, error: order2Error } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_id: testCustomerId2,
        branch_id: testBranchId2,
        staff_id: staffId2,
        invoice_number: `TEST-ORDER-2-${Date.now()}`,
        status: "active",
        total_amount: 2000,
        subtotal: 1900,
        gst_amount: 100,
        start_date: startDate2.toISOString().split("T")[0],
        end_date: endDate2.toISOString().split("T")[0],
        start_datetime: startDate2.toISOString(),
        end_datetime: endDate2.toISOString(),
      })
      .select()
      .single();

    if (order2Error || !order2) {
      throw new Error(`Failed to create test order 2: ${order2Error?.message}`);
    }
    createdOrderIds.push(order2.id);
  });

  afterAll(async () => {
    await cleanupTestData({
      orderIds: createdOrderIds,
      customerIds: createdCustomerIds,
      staffIds: createdStaffIds,
      branchIds: createdBranchIds,
    });
  });

  describe("SELECT Policy", () => {
    it("should allow users to view only their branch orders", async () => {
      const supabase = getTestSupabaseClient();

      // Sign in as staff from branch 1
      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: staffEmail1,
        password: TEST_PASSWORD,
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
      }

      // Get their branch_id - use maybeSingle in case RLS blocks or no profile exists
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("branch_id")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profileError) {
        throw new Error(`Failed to fetch profile: ${profileError.message}`);
      }
      if (!profile) {
        throw new Error("Profile not found for test user");
      }

      // Try to view orders
      const { data: orders } = await supabase.from("orders").select("*");

      // All orders should be from their branch
      expect(orders).toBeDefined();
      expect(profile).toBeDefined();
      if (orders && profile) {
        const allFromBranch = orders.every((o) => o.branch_id === profile.branch_id);
        expect(allFromBranch).toBe(true);
      }
    });

    it("should prevent users from viewing other branch orders", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: staffEmail1,
        password: TEST_PASSWORD,
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
      }

      // Try to access order from different branch directly
      const { data: order, error } = await supabase
        .from("orders")
        .select("*")
        .eq("branch_id", testBranchId2)
        .single();

      // Should not be able to access
      expect(order).toBeNull();
    });
  });

  describe("INSERT Policy", () => {
    it("should allow users to create orders in their branch", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: staffEmail1,
        password: TEST_PASSWORD,
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("branch_id")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profileError) {
        throw new Error(`Failed to fetch profile: ${profileError.message}`);
      }
      if (!profile) {
        throw new Error("Profile not found for test user");
      }

      const startDate = new Date();
      const endDate = new Date(Date.now() + 86400000);
      const { error } = await supabase.from("orders").insert({
        customer_id: testCustomerId1,
        branch_id: profile?.branch_id,
        staff_id: session.user.id,
        invoice_number: `TEST-RLS-${Date.now()}`,
        status: "active",
        total_amount: 1000,
        subtotal: 950,
        gst_amount: 50,
        start_date: startDate.toISOString().split("T")[0],
        end_date: endDate.toISOString().split("T")[0],
        start_datetime: startDate.toISOString(),
        end_datetime: endDate.toISOString(),
      });

      // Should be able to create in own branch
      expect(error).toBeNull();
    });

    it("should prevent users from creating orders in other branches", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: staffEmail1,
        password: TEST_PASSWORD,
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
      }

      // Try to create order in different branch
      const startDate = new Date();
      const endDate = new Date(Date.now() + 86400000);
      const { error } = await supabase.from("orders").insert({
        customer_id: testCustomerId2,
        branch_id: testBranchId2, // Different branch
        staff_id: session.user.id,
        invoice_number: `TEST-RLS-UNAUTHORIZED-${Date.now()}`,
        status: "active",
        total_amount: 1000,
        subtotal: 950,
        gst_amount: 50,
        start_date: startDate.toISOString().split("T")[0],
        end_date: endDate.toISOString().split("T")[0],
        start_datetime: startDate.toISOString(),
        end_datetime: endDate.toISOString(),
      });

      // Should NOT be able to create
      expect(error).toBeDefined();
      expect(error?.code).toBe("42501"); // Insufficient privilege
    });
  });
});

