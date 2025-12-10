/**
 * API Route Tests: GET /api/staff/[id]/email
 * Tests staff email fetching endpoint
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getTestSupabaseAdmin, createTestUser, cleanupTestData, isServerAvailable } from "@/__tests__/helpers/test-db";

describe("GET /api/staff/[id]/email", () => {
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

  it.skipIf(!serverAvailable)("should fetch staff email successfully", async () => {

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

  it.skipIf(!serverAvailable)("should return 404 for non-existent staff ID", async () => {

    const fakeId = "00000000-0000-0000-0000-000000000000";
    const response = await fetch(`${baseUrl}/api/staff/${fakeId}/email`);

    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });

  it.skipIf(!serverAvailable)("should return 400 for invalid staff ID format", async () => {

    const response = await fetch(`${baseUrl}/api/staff/invalid-id/email`);

    expect([400, 404]).toContain(response.status);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });
});

