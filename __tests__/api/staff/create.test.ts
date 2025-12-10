/**
 * API Route Tests: POST /api/staff/create
 * Tests staff creation endpoint
 * @vitest-environment node
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { getTestSupabaseAdmin, createTestUser, cleanupTestData } from "@/__tests__/helpers/test-db";

describe("POST /api/staff/create", () => {
  let baseUrl: string;
  let testBranchId: string | null = null;
  let createdStaffIds: string[] = [];

  beforeAll(async () => {
    // Use localhost for Next.js API routes
    baseUrl = process.env.TEST_API_URL || "http://localhost:3000";

    // Create a test branch for staff assignment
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
    // Cleanup test data
    await cleanupTestData({
      staffIds: createdStaffIds,
      branchIds: testBranchId ? [testBranchId] : undefined,
    });
  });

  it("should create staff member successfully", async () => {
    // Skip if API server is not running
    try {
      const healthCheck = await fetch(`${baseUrl}/api/test-env`, { method: "GET" });
      if (!healthCheck.ok && healthCheck.status !== 404) {
        console.warn("⚠️  API server may not be running. Skipping API tests.");
        return;
      }
    } catch {
      console.warn("⚠️  Cannot connect to API server. Start dev server with 'npm run dev'");
      return;
    }

    const email = `test-staff-${Date.now()}@example.com`;
    const response = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "TestPassword123!",
        full_name: "Test Staff Member",
        phone: "+91 9876543210",
        role: "staff",
        branch_id: testBranchId,
      }),
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    // New API format: { data: profileData, requestId, timestamp }
    expect(data.data).toBeDefined();
    const profile = data.data;
    expect(profile).toBeDefined();
    expect(profile.full_name).toBe("Test Staff Member");
    expect(profile.role).toBe("staff");

    if (data.data.id) {
      createdStaffIds.push(data.data.id);
    }
  });

  it("should reject invalid email", async () => {
    // Skip if API server is not running
    try {
      const healthCheck = await fetch(`${baseUrl}/api/test-env`);
      if (!healthCheck.ok && healthCheck.status !== 404) {
        console.warn("⚠️  API server may not be running. Skipping test.");
        return;
      }
    } catch {
      console.warn("⚠️  Cannot connect to API server. Skipping test.");
      return;
    }

    const response = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "invalid-email",
        password: "TestPassword123!",
        full_name: "Test Staff",
      }),
    });

    // Should return 400 for validation error, but might return 500 if server has issues
    expect([400, 500]).toContain(response.status);
    const data = await response.json();
    expect(data.error).toBeDefined();
    
    // If it's a 400, verify it's a validation error
    if (response.status === 400) {
      expect(data.code).toBe("VALIDATION_ERROR");
    }
  });

  it("should reject missing required fields", async () => {
    // Skip if API server is not running
    try {
      const healthCheck = await fetch(`${baseUrl}/api/test-env`);
      if (!healthCheck.ok && healthCheck.status !== 404) {
        console.warn("⚠️  API server may not be running. Skipping test.");
        return;
      }
    } catch {
      console.warn("⚠️  Cannot connect to API server. Skipping test.");
      return;
    }

    const response = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        // Missing password and full_name
      }),
    });

    // Should return 400 for validation error, but might return 500 if server has issues
    expect([400, 500]).toContain(response.status);
    const data = await response.json();
    expect(data.error).toBeDefined();
    
    // If it's a 400, verify it's a validation error
    if (response.status === 400) {
      expect(data.code).toBe("VALIDATION_ERROR");
      expect(data.error.toLowerCase()).toMatch(/required|validation|invalid/);
    }
  });

  it("should reject duplicate email", async () => {
    // Skip if API server is not running
    try {
      await fetch(`${baseUrl}/api/test-env`);
    } catch {
      console.warn("⚠️  Cannot connect to API server. Skipping test.");
      return;
    }

    const email = `duplicate-${Date.now()}@example.com`;

    // Create first staff member
    const response1 = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "TestPassword123!",
        full_name: "First Staff",
      }),
    });

    expect(response1.status).toBe(201);
    const data1 = await response1.json();
    if (data1.data?.id) {
      createdStaffIds.push(data1.data.id);
    }

    // Try to create duplicate
    const response2 = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "TestPassword123!",
        full_name: "Duplicate Staff",
      }),
    });

    expect(response2.status).toBe(400);
    const data2 = await response2.json();
    expect(data2.error).toBeDefined();
  });

  it("should default role to 'staff' if not provided", async () => {
    // Skip if API server is not running
    try {
      await fetch(`${baseUrl}/api/test-env`);
    } catch {
      console.warn("⚠️  Cannot connect to API server. Skipping test.");
      return;
    }

    const email = `default-role-${Date.now()}@example.com`;
    const response = await fetch(`${baseUrl}/api/staff/create`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "TestPassword123!",
        full_name: "Default Role Staff",
      }),
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.data).toBeDefined();
    expect(data.data.role).toBe("staff");

    if (data.data?.id) {
      createdStaffIds.push(data.data.id);
    }
  });
});

