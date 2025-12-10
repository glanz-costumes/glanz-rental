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
  let superAdminEmail: string;
  let branchAdminEmail: string;
  let staffEmail: string;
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
    superAdminEmail = `superadmin-${Date.now()}@test.com`;
    const superAdmin = await createTestUser(
      superAdminEmail,
      "TestPassword123!",
      "super_admin"
    );
    superAdminId = superAdmin.id;
    createdStaffIds.push(superAdminId);

    branchAdminEmail = `branchadmin-${Date.now()}@test.com`;
    const branchAdmin = await createTestUser(
      branchAdminEmail,
      "TestPassword123!",
      "branch_admin",
      testBranchId1
    );
    branchAdminId = branchAdmin.id;
    createdStaffIds.push(branchAdminId);

    staffEmail = `staff-${Date.now()}@test.com`;
    const staff = await createTestUser(
      staffEmail,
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
        email: superAdminEmail,
        password: "TestPassword123!",
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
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
        email: branchAdminEmail,
        password: "TestPassword123!",
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
      }

      // Get their branch_id
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("branch_id")
        .eq("id", session.user.id)
        .maybeSingle();

      if (profileError || !profile) {
        throw new Error(`Failed to fetch profile: ${profileError?.message || "Profile not found"}`);
      }

      // Try to view branches
      const { data: branches } = await supabase
        .from("branches")
        .select("*");

      // Should only see their branch + main branch (if exists)
      expect(branches).toBeDefined();
      if (branches) {
        // All returned branches should be either their branch or main branch
        const allAllowed = branches.every(
          (b) => b.id === profile.branch_id || b.is_main === true
        );
        expect(allAllowed).toBe(true);
      }
    });
  });

  describe("INSERT/UPDATE/DELETE Policy", () => {
    it("should allow super_admin to create branches", async () => {
      const supabase = getTestSupabaseClient();

      const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
        email: superAdminEmail,
        password: "TestPassword123!",
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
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
        email: branchAdminEmail,
        password: "TestPassword123!",
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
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
        email: staffEmail,
        password: "TestPassword123!",
      });

      if (authError || !session) {
        throw new Error(`Failed to sign in test user: ${authError?.message}`);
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

