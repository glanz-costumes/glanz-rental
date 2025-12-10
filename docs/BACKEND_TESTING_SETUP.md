# Backend Testing Setup - Complete ✅

## 📦 Installed Packages

All required packages have been installed:

```json
{
  "devDependencies": {
    "undici": "^7.16.0",      // Better fetch for Node.js
    "msw": "^2.12.4",         // Mock Service Worker (optional)
    "dotenv": "^17.2.3"       // Environment variables
  }
}
```

## ✅ Completed Setup

### 1. **Test Environment Configuration**
- ✅ Updated `vitest.setup.ts` to load `.env.test` file
- ✅ Configured `vitest.config.ts` to support both `jsdom` and `node` environments
- ✅ Added `@vitest-environment node` directive to backend tests

### 2. **Test Helpers Created**
- ✅ `__tests__/helpers/test-db.ts` - Database utilities:
  - `getTestSupabaseAdmin()` - Admin client (bypasses RLS)
  - `getTestSupabaseClient()` - Regular client (respects RLS)
  - `createTestUser()` - Create test users with roles
  - `setupTestData()` - Setup test data
  - `cleanupTestData()` - Cleanup after tests

### 3. **API Route Tests**
- ✅ `__tests__/api/staff/create.test.ts` - POST /api/staff/create
- ✅ `__tests__/api/staff/delete.test.ts` - POST /api/staff/delete
- ✅ `__tests__/api/staff/email.test.ts` - GET /api/staff/[id]/email

### 4. **Database RPC Function Tests**
- ✅ `__tests__/database/rpc/create-order.test.ts` - Tests `create_order_with_items` RPC function

### 5. **RLS Policy Tests**
- ✅ `__tests__/database/rls/branches-rls.test.ts` - Branch access policies
- ✅ `__tests__/database/rls/orders-rls.test.ts` - Order access policies

### 6. **Test Scripts Added**
- ✅ `npm test` - Run all tests
- ✅ `npm run test:api` - Run API route tests only
- ✅ `npm run test:database` - Run database function tests only
- ✅ `npm run test:rls` - Run RLS policy tests only
- ✅ `npm run test:watch` - Run tests in watch mode

### 7. **Documentation**
- ✅ `README_TESTING.md` - Complete testing guide
- ✅ `docs/BACKEND_TESTING_SETUP.md` - This file

## 🚀 How to Use

### Step 1: Create `.env.test` File

Create `.env.test` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_test_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_test_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_test_service_role_key

# Optional: For RLS testing
TEST_SUPER_ADMIN_EMAIL=superadmin@test.com
TEST_SUPER_ADMIN_PASSWORD=TestPassword123!
TEST_BRANCH_ADMIN_EMAIL=branchadmin@test.com
TEST_BRANCH_ADMIN_PASSWORD=TestPassword123!
TEST_STAFF_EMAIL=staff@test.com
TEST_STAFF_PASSWORD=TestPassword123!
```

### Step 2: Run Tests

```bash
# Run all tests
npm test

# Run specific test suites
npm run test:api
npm run test:database
npm run test:rls

# Run with coverage
npm run test:coverage
```

## 📝 Test Structure

```
__tests__/
├── api/                          # API route tests
│   └── staff/
│       ├── create.test.ts        # ✅ Staff creation
│       ├── delete.test.ts        # ✅ Staff deletion
│       └── email.test.ts         # ✅ Email fetching
├── database/
│   ├── rpc/                      # Database RPC function tests
│   │   └── create-order.test.ts  # ✅ Order creation RPC
│   └── rls/                      # RLS policy tests
│       ├── branches-rls.test.ts  # ✅ Branch access policies
│       └── orders-rls.test.ts    # ✅ Order access policies
└── helpers/
    └── test-db.ts                # ✅ Test utilities
```

## ⚠️ Important Notes

### API Route Tests
- **Requires Next.js dev server running**: Start with `npm run dev` before running API tests
- Tests will skip gracefully if server is not available
- Tests use `http://localhost:3000` by default (set `TEST_API_URL` to override)

### Database RPC Function Tests
- **Requires database function to exist**: Ensure `create_order_with_items` function exists in your database
- Tests use service role key to bypass RLS
- Tests clean up after themselves

### RLS Policy Tests
- **Requires test users**: Create test users with different roles before running
- Tests will skip if credentials are not configured
- Tests verify that users can only access their own branch data

## 🐛 Known Issues & Solutions

### Issue: "Cannot connect to API server"
**Solution**: Start Next.js dev server: `npm run dev`

### Issue: "RPC function does not exist"
**Solution**: Run the migration that creates the function:
```sql
-- Run migrations/003-create-order-transaction-function.sql
```

### Issue: "Test credentials not configured"
**Solution**: Create test users in your database or set `TEST_*_EMAIL` and `TEST_*_PASSWORD` in `.env.test`

### Issue: "photo_url cannot be null"
**Solution**: Tests now use empty string `""` instead of `null` for optional photo URLs

## 📊 Test Coverage

Current test coverage includes:
- ✅ API route validation and error handling
- ✅ Database RPC function atomicity
- ✅ RLS policy enforcement
- ✅ Data cleanup and isolation

## 🎯 Next Steps

1. **Create `.env.test`** with your test credentials
2. **Create test users** for RLS testing (optional)
3. **Run tests**: `npm test`
4. **Add more tests** as needed for other API routes and database functions

## 📚 Resources

- [Vitest Documentation](https://vitest.dev/)
- [Supabase Testing Guide](https://supabase.com/docs/guides/testing)
- [Next.js API Routes Testing](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)

---

**Status**: ✅ Complete - All backend testing infrastructure is set up and ready to use!

