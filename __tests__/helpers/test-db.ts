/**
 * Test Database Helpers
 * Utilities for setting up and cleaning up test data
 */

import { createClient } from "@supabase/supabase-js";

/**
 * Check if the local API test server is available.
 *
 * The health-check target is a fixed string literal (the documented default
 * dev-server origin from README_TESTING.md) so no environment or caller
 * input ever flows into the request URL. Override the port for the API
 * tests themselves via TEST_API_URL; this probe intentionally always checks
 * the default origin only.
 */
export async function isServerAvailable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000); // 3 second timeout

    const healthCheck = await fetch("http://localhost:3000/api/test-env", {
      method: "GET",
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    // 404 is acceptable (route might not exist), but other errors indicate server issues
    if (!healthCheck.ok && healthCheck.status !== 404) {
      return false;
    }
    return true;
  } catch (error: any) {
    return false;
  }
}

/**
 * Check if API server is available
 * Throws error if not available (tests will be skipped by vitest if needed)
 * Use isServerAvailable() if you want to skip tests gracefully
 */
export async function ensureServerAvailable(): Promise<void> {
  const available = await isServerAvailable();
  if (!available) {
    throw new Error("API server is not available. Start with 'npm run dev' to run API integration tests.");
  }
}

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

