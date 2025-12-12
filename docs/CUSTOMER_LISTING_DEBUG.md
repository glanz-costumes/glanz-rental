# Customer Listing Debug Guide

## Issue
Customers page shows "No customers yet" even when customers exist in the database.

## Possible Causes

1. **RLS Policy Conflict**: There are two different RLS policies:
   - `001-consolidated-rls-policies-final.sql` - Branch-isolated (users see only their branch customers)
   - `update-customer-rls-shared.sql` - Shared (all authenticated users see all customers)

2. **Branch Filtering**: When `branchId` is `null`, the query doesn't filter, but RLS might still be blocking results.

3. **Missing branch_id**: Customers might not have `branch_id` set, so they don't match any branch filter.

## Debugging Steps

1. **Check Browser Console**: Look for the debug logs added to `lib/queries/customers.ts`:
   ```
   Customers query result: {
     customersCount: 0,
     totalCount: 0,
     branchId: null,
     searchQuery: undefined,
     page: 1,
     pageSize: 25
   }
   ```

2. **Check RLS Policies**: Run this in Supabase SQL Editor:
   ```sql
   SELECT 
     schemaname,
     tablename,
     policyname,
     permissive,
     roles,
     cmd,
     qual,
     with_check
   FROM pg_policies
   WHERE tablename = 'customers';
   ```

3. **Check Customer Data**: Run this in Supabase SQL Editor:
   ```sql
   SELECT 
     COUNT(*) as total_customers,
     COUNT(branch_id) as customers_with_branch,
     COUNT(*) - COUNT(branch_id) as customers_without_branch
   FROM customers;
   ```

4. **Test Query Directly**: Run this in Supabase SQL Editor (replace with your user ID):
   ```sql
   SELECT id, name, phone, branch_id 
   FROM customers 
   LIMIT 10;
   ```

## Solution

The fix has been applied to:
- `lib/queries/customers.ts` - Added debugging and included `branch_id` in select
- `app/(dashboard)/customers/page.tsx` - Fixed branch ID handling

## Next Steps

1. Refresh the customers page
2. Check browser console for debug logs
3. Verify RLS policies match your requirements (shared vs branch-isolated)
4. If RLS is branch-isolated, ensure customers have `branch_id` set
5. If RLS is shared, the query should work without branch filtering

