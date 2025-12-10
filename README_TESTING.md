# Backend Testing Guide

This guide explains how to test backend functions, database RPC functions, and RLS policies.

## 📦 Installed Packages

- **`undici`**: Better `fetch` support in Node.js for testing Next.js API routes
- **`msw`**: Mock Service Worker for API mocking (optional)
- **`dotenv`**: Load test environment variables

## 🚀 Setup

### 1. Create `.env.test` File

Copy the example file and fill in your test credentials:

```bash
# Create .env.test file
cp .env.test.example .env.test
```

Fill in your test Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your_test_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_test_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_test_service_role_key

# Optional: Test user credentials for RLS testing
TEST_SUPER_ADMIN_EMAIL=superadmin@test.com
TEST_SUPER_ADMIN_PASSWORD=TestPassword123!
TEST_BRANCH_ADMIN_EMAIL=branchadmin@test.com
TEST_BRANCH_ADMIN_PASSWORD=TestPassword123!
TEST_STAFF_EMAIL=staff@test.com
TEST_STAFF_PASSWORD=TestPassword123!
```

**⚠️ Important**: Never commit `.env.test` to git. It's already in `.gitignore`.

### 2. Create Test Users (for RLS Testing)

If you want to test RLS policies, create test users in your test database:

```sql
-- Create test super admin
-- (Use Supabase dashboard or SQL editor)

-- Create test branch admin
-- (Use Supabase dashboard or SQL editor)

-- Create test staff
-- (Use Supabase dashboard or SQL editor)
```

Or use the API route to create them:

```bash
# Create test staff via API
curl -X POST http://localhost:3000/api/staff/create \
  -H "Content-Type: application/json" \
  -d '{
    "email": "staff@test.com",
    "password": "TestPassword123!",
    "full_name": "Test Staff",
    "role": "staff"
  }'
```

## 🧪 Running Tests

### Run All Tests
```bash
npm test
```

### Run API Route Tests Only
```bash
npm run test:api
```

### Run Database Function Tests Only
```bash
npm run test:database
```

### Run RLS Policy Tests Only
```bash
npm run test:rls
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Tests with Coverage
```bash
npm run test:coverage
```

## 📁 Test Structure

```
__tests__/
├── api/                    # API route tests
│   └── staff/
│       ├── create.test.ts  # POST /api/staff/create
│       ├── delete.test.ts  # POST /api/staff/delete
│       └── email.test.ts   # GET /api/staff/[id]/email
├── database/
│   ├── rpc/                # Database RPC function tests
│   │   └── create-order.test.ts
│   └── rls/               # RLS policy tests
│       ├── branches-rls.test.ts
│       └── orders-rls.test.ts
└── helpers/
    └── test-db.ts          # Test utilities and helpers
```

## 🧩 Test Helpers

### `getTestSupabaseAdmin()`
Get Supabase admin client (bypasses RLS) for setup/cleanup.

### `getTestSupabaseClient()`
Get Supabase client with anon key (respects RLS) for RLS testing.

### `createTestUser(email, password, role, branchId?)`
Create a test user with specific role.

### `setupTestData()`
Setup test data (branches, customers, etc.).

### `cleanupTestData(ids)`
Cleanup test data after tests.

## 📝 Writing Tests

### Example: API Route Test

```typescript
import { describe, it, expect } from "vitest";

describe("POST /api/staff/create", () => {
  it("should create staff member successfully", async () => {
    const response = await fetch("http://localhost:3000/api/staff/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "test@example.com",
        password: "TestPassword123!",
        full_name: "Test Staff",
      }),
    });

    expect(response.status).toBe(201);
    const data = await response.json();
    expect(data.data).toBeDefined();
  });
});
```

### Example: Database RPC Function Test

```typescript
import { describe, it, expect } from "vitest";
import { getTestSupabaseAdmin } from "@/__tests__/helpers/test-db";

describe("create_order_with_items RPC", () => {
  it("should create order with items atomically", async () => {
    const supabase = getTestSupabaseAdmin();

    const { data, error } = await supabase.rpc("create_order_with_items", {
      p_customer_id: testCustomerId,
      p_branch_id: testBranchId,
      // ... other parameters
    });

    expect(error).toBeNull();
    expect(data).toBeDefined();
  });
});
```

### Example: RLS Policy Test

```typescript
import { describe, it, expect } from "vitest";
import { getTestSupabaseClient } from "@/__tests__/helpers/test-db";

describe("Branches RLS", () => {
  it("should restrict branch_admin to their own branch", async () => {
    const supabase = getTestSupabaseClient();

    // Sign in as branch admin
    await supabase.auth.signInWithPassword({
      email: "branchadmin@test.com",
      password: "TestPassword123!",
    });

    // Try to view branches
    const { data: branches } = await supabase
      .from("branches")
      .select("*");

    // Should only see their branch + main branch
    expect(branches?.every(b => 
      b.id === profile.branch_id || b.is_main === true
    )).toBe(true);
  });
});
```

## ⚠️ Important Notes

1. **Test Database**: Use a separate test database or ensure cleanup after tests.

2. **Service Role Key**: Required for admin operations. Never expose in client-side code.

3. **RLS Testing**: Requires test users with different roles. Create them before running RLS tests.

4. **API Routes**: Tests assume Next.js dev server is running on `localhost:3000`. Set `TEST_API_URL` env var to override.

5. **Cleanup**: Always cleanup test data in `afterAll` hooks to prevent test pollution.

## 🐛 Troubleshooting

### "NEXT_PUBLIC_SUPABASE_URL not set"
- Create `.env.test` file with your Supabase credentials.

### "SUPABASE_SERVICE_ROLE_KEY not set"
- Add `SUPABASE_SERVICE_ROLE_KEY` to `.env.test`.
- Get it from Supabase Dashboard → Settings → API.

### "Test credentials not configured"
- RLS tests require test user credentials.
- Create test users or set `TEST_*_EMAIL` and `TEST_*_PASSWORD` in `.env.test`.

### "Cannot connect to API"
- Ensure Next.js dev server is running: `npm run dev`
- Or set `TEST_API_URL` to your API endpoint.

## 📚 Resources

- [Vitest Documentation](https://vitest.dev/)
- [Supabase Testing Guide](https://supabase.com/docs/guides/testing)
- [Next.js API Routes Testing](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)

