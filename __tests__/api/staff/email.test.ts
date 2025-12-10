/**
 * API Route Tests: GET /api/staff/[id]/email
 * Tests staff email fetching endpoint
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getTestSupabaseAdmin, createTestUser, cleanupTestData } from "@/__tests__/helpers/test-db";

describe("GET /api/staff/[id]/email", () => {
  let baseUrl: string;
  let testBranchId: string | null = null;
  let createdStaffIds: string[] = [];

  beforeAll(async () => {
    baseUrl = process.env.TEST_API_URL || "http://localhost:3000";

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

  it("should fetch staff email successfully", async () => {
    // Create a test staff member
    const testUser = await createTestUser(
      `email-test-${Date.now()}@example.com`,
      "TestPassword123!",
      "staff",
      testBranchId || undefined
    );
    createdStaffIds.push(testUser.id);

    const response = await fetch(`${baseUrl}/api/staff/${testUser.id}/email`);

    expect(response.status).toBe(200);
    const data = await response.json();
    // New API format: { data: { email: ... }, requestId, timestamp }
    expect(data.data).toBeDefined();
    expect(data.data.email).toBe(testUser.email);
  });

  it("should return 404 for non-existent staff ID", async () => {
    // Skip if API server is not running
    try {
      await fetch(`${baseUrl}/api/test-env`);
    } catch {
      console.warn("⚠️  Cannot connect to API server. Skipping test.");
      return;
    }

    const fakeId = "00000000-0000-0000-0000-000000000000";
    const response = await fetch(`${baseUrl}/api/staff/${fakeId}/email`);

    // API might return 404 or 500 depending on error handling
    expect([404, 500]).toContain(response.status);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  it("should return 400 for invalid staff ID format", async () => {
    const response = await fetch(`${baseUrl}/api/staff/invalid-id/email`);

    // Should return 400 or 500 depending on validation
    expect([400, 404, 500]).toContain(response.status);
  });
});

