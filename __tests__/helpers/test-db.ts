/**
 * Test Database Helpers
 * Utilities for setting up and cleaning up test data
 */

import { createClient } from "@supabase/supabase-js";

/**
 * Get Supabase admin client (bypasses RLS)
 * Uses service role key for testing
 */
export function getTestSupabaseAdmin() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is required for tests");
  }

  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for admin operations");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Get Supabase client with anon key (respects RLS)
 * Use this for testing RLS policies
 */
export function getTestSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is required for tests");
  }

  if (!anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY is required for tests");
  }

  return createClient(supabaseUrl, anonKey);
}

/**
 * Setup test data (branches, customers, etc.)
 */
export async function setupTestData() {
  const supabase = getTestSupabaseAdmin();

  // Create test branch
  const { data: branch, error: branchError } = await supabase
    .from("branches")
    .insert({
      name: `Test Branch ${Date.now()}`,
      address: "Test Address",
      phone: "+91 1234567890",
    })
    .select()
    .single();

  if (branchError) {
    throw new Error(`Failed to create test branch: ${branchError.message}`);
  }

  return {
    branch,
    cleanup: async () => {
      // Cleanup will be handled by individual tests
    },
  };
}

/**
 * Cleanup test data
 */
export async function cleanupTestData(ids: {
  branchIds?: string[];
  customerIds?: string[];
  orderIds?: string[];
  staffIds?: string[];
}) {
  const supabase = getTestSupabaseAdmin();

  // Delete in reverse order of dependencies
  if (ids.orderIds && ids.orderIds.length > 0) {
    await supabase.from("order_items").delete().in("order_id", ids.orderIds);
    await supabase.from("orders").delete().in("id", ids.orderIds);
  }

  if (ids.customerIds && ids.customerIds.length > 0) {
    await supabase.from("customers").delete().in("id", ids.customerIds);
  }

  if (ids.staffIds && ids.staffIds.length > 0) {
    // Delete auth users (cascades to profiles)
    for (const staffId of ids.staffIds) {
      await supabase.auth.admin.deleteUser(staffId).catch(() => {
        // Ignore errors if user doesn't exist
      });
    }
  }

  if (ids.branchIds && ids.branchIds.length > 0) {
    await supabase.from("branches").delete().in("id", ids.branchIds);
  }
}

/**
 * Create a test user with specific role
 */
export async function createTestUser(
  email: string,
  password: string,
  role: "super_admin" | "branch_admin" | "staff",
  branchId?: string
) {
  const supabase = getTestSupabaseAdmin();

  // Create auth user
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (authError || !authData.user) {
    throw new Error(`Failed to create auth user: ${authError?.message}`);
  }

  // Create profile
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .insert({
      id: authData.user.id,
      username: email.split("@")[0],
      role,
      branch_id: branchId || null,
      full_name: `Test ${role}`,
      phone: "+91 1234567890",
      is_active: true,
    })
    .select()
    .single();

  if (profileError) {
    // Cleanup auth user if profile creation fails
    await supabase.auth.admin.deleteUser(authData.user.id);
    throw new Error(`Failed to create profile: ${profileError.message}`);
  }

  return {
    id: authData.user.id,
    email: authData.user.email!,
    profile,
    cleanup: async () => {
      await supabase.auth.admin.deleteUser(authData.user.id);
    },
  };
}

