# RLS Policies Migration Guide

This document explains the Row-Level Security (RLS) policies for the Glanz Rental application and the order in which migrations should be applied.

## Migration Order

Apply these migrations in the following order:

### 1. First: Fix Branches RLS Policies
```sql
-- Run: migrations/fix-branches-rls-insert.sql
-- Purpose: Allows super_admin to create branches
-- Issue Fixed: Missing WITH CHECK clause for INSERT operations
```

```sql
-- Run: migrations/fix-branches-rls-view-main.sql
-- Purpose: Allows all users to view the main branch
-- Issue Fixed: Branch names not showing in dashboard
```

### 2. Second: Add Main Branch (if needed)
```sql
-- Run: migrations/add-panampalli-branch.sql
-- Purpose: Adds Panampalli branch as the main branch
-- Note: Only run if you need to add this specific branch
```

### 3. Third: Fix Orders RLS Policies (CRITICAL)
```sql
-- Run: migrations/fix-orders-rls-insert-comprehensive.sql
-- Purpose: Fixes all RLS policies for orders and order_items tables
-- Issue Fixed: "new row violates row-level security policy for table 'orders'"
```

## RLS Policy Overview

### Orders Table Policies

#### INSERT Policy: "Users can create orders"
- **Super Admin**: Can create orders in any branch
- **Staff/Branch Admin**: Can create orders in:
  - Their assigned branch (if branch_id is set)
  - Main branch (if branch_id is NULL or creating in main branch)
- **Requirement**: `staff_id` must equal `auth.uid()` (only creator can be staff)

#### SELECT Policy: "Users can view orders"
- **Super Admin**: Can view all orders from all branches
- **Staff**: Can view orders from:
  - Their assigned branch
  - Main branch (if branch_id is NULL)

#### UPDATE Policy: "Users can update orders"
- **Super Admin**: Can update all orders
- **Branch Admin**: Can update any order in their branch
- **Staff**: Can update orders they created in their branch
- **Main Branch**: Users with NULL branch_id can update orders they created in main branch

### Order Items Table Policies

#### INSERT Policy: "Users can insert order items"
- Must match the order creation permissions
- Only the order creator (`staff_id = auth.uid()`) can add items

#### SELECT Policy: "Users can view order items"
- Must match the order view permissions
- Items are visible if the parent order is visible

#### UPDATE Policy: "Users can update order items"
- Must match the order update permissions
- Allows updating quantities, prices, etc. during returns

### Branches Table Policies

#### SELECT Policy: "Users can view own branch and main branch"
- **Super Admin**: Can view all branches
- **All Users**: Can view their assigned branch
- **All Users**: Can view the main branch (for dashboard display)

#### INSERT/UPDATE/DELETE Policy: "Super admins can manage branches"
- Only super_admin can create, update, or delete branches

## Common Issues and Solutions

### Issue 1: "new row violates row-level security policy for table 'orders'"
**Solution**: Run `migrations/fix-orders-rls-insert-comprehensive.sql`

**Root Cause**: The INSERT policy was too restrictive and didn't handle:
- Users with NULL branch_id
- Creating orders in the main branch
- branch_admin role properly

### Issue 2: Branch names not showing in dashboard
**Solution**: Run `migrations/fix-branches-rls-view-main.sql`

**Root Cause**: The SELECT policy on branches was too restrictive and didn't allow viewing the main branch in join queries.

### Issue 3: Cannot create branches
**Solution**: Run `migrations/fix-branches-rls-insert.sql`

**Root Cause**: Missing WITH CHECK clause in the RLS policy for INSERT operations.

## Testing After Migration

After applying the migrations, test the following:

1. **Order Creation**:
   - Super admin creates order in any branch ✅
   - Staff creates order in their branch ✅
   - Staff creates order in main branch (if branch_id is NULL) ✅

2. **Order Viewing**:
   - Super admin sees all orders ✅
   - Staff sees orders from their branch ✅
   - Staff sees orders from main branch (if branch_id is NULL) ✅

3. **Branch Viewing**:
   - All users can see main branch name in dashboard ✅
   - Users can see their assigned branch ✅

## Verification Queries

After applying migrations, run these to verify:

```sql
-- Check orders policies
SELECT policyname, cmd, with_check
FROM pg_policies
WHERE tablename = 'orders'
ORDER BY cmd, policyname;

-- Check order_items policies
SELECT policyname, cmd, with_check
FROM pg_policies
WHERE tablename = 'order_items'
ORDER BY cmd, policyname;

-- Check branches policies
SELECT policyname, cmd, qual, with_check
FROM pg_policies
WHERE tablename = 'branches'
ORDER BY policyname;
```

## Notes

- All policies use `auth.uid()` to identify the current user
- Policies check the `profiles` table for user role and branch assignment
- The `is_main` flag on branches is used to identify the main branch
- NULL branch_id is handled explicitly in all policies
