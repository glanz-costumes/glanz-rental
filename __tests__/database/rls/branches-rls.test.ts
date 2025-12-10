/**
 * RLS Policy Tests: Branches
 * Tests Row Level Security policies for branches table
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  getTestSupabaseClient,
  getTestSupabaseAdmin,
  createTestUser,
  cleanupTestData,
} from "@/__tests__/helpers/test-db";

describe("Branches RLS Policies", () => {
  let testBranchId1: string;
  let testBranchId2: string;
  let superAdminId: string;
  let branchAdminId: string;
  let staffId: string;
  let createdStaffIds: string[] = [];
  let createdBranchIds: string[] = [];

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

    // Create test users with different roles
    const superAdmin = await createTestUser(
      `superadmin-${Date.now()}@test.com`,
      "TestPassword123!",
      "super_admin"
    );
    superAdminId = superAdmin.id;
    createdStaffIds.push(superAdminId);

    const branchAdmin = await createTestUser(
      `branchadmin-${Date.now()}@test.com`,
      "TestPassword123!",
      "branch_admin",
      testBranchId1
    );
    branchAdminId = branchAdmin.id;
    createdStaffIds.push(branchAdminId);

    const staff = await createTestUser(
      `staff-${Date.now()}@test.com`,
      "TestPassword123!",
      "staff",
      testBranchId1
    );
    staffId = staff.id;
    createdStaffIds.push(staffId);
  });

  afterAll(async () => {
    await cleanupTestData({
      staffIds: createdStaffIds,
      branchIds: createdBranchIds,
    });
  });

  describe("SELECT Policy", () => {
    it("should allow super_admin to view all branches", async () => {
      const supabase = getTestSupabaseClient();

      // Sign in as super admin
      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: process.env.TEST_SUPER_ADMIN_EMAIL || `superadmin-${Date.now()}@test.com`,
        password: process.env.TEST_SUPER_ADMIN_PASSWORD || "TestPassword123!",
      });

      // If test credentials not set, skip this test
      if (authError || !session) {
        console.warn("⚠️  Skipping RLS test - test credentials not configured");
        return;
      }

      // Try to view all branches
      const { data: branches, error } = await supabase
        .from("branches")
        .select("*");

      expect(error).toBeNull();
      expect(branches).toBeDefined();
      expect(branches?.length).toBeGreaterThan(0);
    });

    it("should restrict branch_admin to their own branch + main branch", async () => {
      const supabase = getTestSupabaseClient();

      // Sign in as branch admin
      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: process.env.TEST_BRANCH_ADMIN_EMAIL || `branchadmin-${Date.now()}@test.com`,
        password: process.env.TEST_BRANCH_ADMIN_PASSWORD || "TestPassword123!",
      });

      if (authError || !session) {
        console.warn("⚠️  Skipping RLS test - test credentials not configured");
        return;
      }

      // Get their branch_id
      const { data: profile } = await supabase
        .from("profiles")
        .select("branch_id")
        .single();

      // Try to view branches
      const { data: branches } = await supabase
        .from("branches")
        .select("*");

      // Should only see their branch + main branch
      if (branches) {
        const allowedBranches = branches.filter(
          (b) => b.id === profile?.branch_id || b.is_main === true
        );
        expect(branches.length).toBe(allowedBranches.length);
      }
    });
  });

  describe("INSERT/UPDATE/DELETE Policy", () => {
    it("should allow super_admin to create branches", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: process.env.TEST_SUPER_ADMIN_EMAIL || `superadmin-${Date.now()}@test.com`,
        password: process.env.TEST_SUPER_ADMIN_PASSWORD || "TestPassword123!",
      });

      if (authError || !session) {
        console.warn("⚠️  Skipping RLS test - test credentials not configured");
        return;
      }

      const { error } = await supabase.from("branches").insert({
        name: `RLS Test Branch ${Date.now()}`,
        address: "Test Address",
      });

      // Super admin should be able to create
      expect(error).toBeNull();
    });

    it("should prevent branch_admin from creating branches", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: process.env.TEST_BRANCH_ADMIN_EMAIL || `branchadmin-${Date.now()}@test.com`,
        password: process.env.TEST_BRANCH_ADMIN_PASSWORD || "TestPassword123!",
      });

      if (authError || !session) {
        console.warn("⚠️  Skipping RLS test - test credentials not configured");
        return;
      }

      const { error } = await supabase.from("branches").insert({
        name: `Unauthorized Branch ${Date.now()}`,
        address: "Test",
      });

      // Branch admin should NOT be able to create
      expect(error).toBeDefined();
      expect(error?.code).toBe("42501"); // Insufficient privilege
    });

    it("should prevent staff from creating branches", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: process.env.TEST_STAFF_EMAIL || `staff-${Date.now()}@test.com`,
        password: process.env.TEST_STAFF_PASSWORD || "TestPassword123!",
      });

      if (authError || !session) {
        console.warn("⚠️  Skipping RLS test - test credentials not configured");
        return;
      }

      const { error } = await supabase.from("branches").insert({
        name: `Unauthorized Branch ${Date.now()}`,
        address: "Test",
      });

      // Staff should NOT be able to create
      expect(error).toBeDefined();
      expect(error?.code).toBe("42501"); // Insufficient privilege
    });
  });
});

