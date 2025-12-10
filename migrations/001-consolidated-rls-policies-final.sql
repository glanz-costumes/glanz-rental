-- ============================================
-- CONSOLIDATED RLS POLICIES - FINAL VERSION
-- This replaces all previous RLS migrations
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================
-- CRITICAL: This will drop ALL existing RLS policies and recreate them
-- Make sure to backup your database before running
-- ============================================

BEGIN;

-- ============================================
-- STEP 1: Drop ALL existing policies
-- ============================================

DO $$ 
DECLARE
    r RECORD;
BEGIN
    RAISE NOTICE 'Dropping all existing RLS policies...';
    
    FOR r IN (
        SELECT schemaname, tablename, policyname 
        FROM pg_policies 
        WHERE tablename IN ('orders', 'order_items', 'customers', 'branches', 'profiles')
    ) LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', 
            r.policyname, r.schemaname, r.tablename);
        RAISE NOTICE 'Dropped policy: % on %.%', r.policyname, r.schemaname, r.tablename;
    END LOOP;
    
    RAISE NOTICE 'All existing policies dropped successfully';
END $$;

-- ============================================
-- STEP 2: PROFILES TABLE POLICIES
-- ============================================

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

COMMENT ON POLICY "Users can view own profile" ON profiles IS 
  'Users can only view their own profile data';

COMMENT ON POLICY "Users can update own profile" ON profiles IS 
  'Users can only update their own profile data';

-- ============================================
-- STEP 3: BRANCHES TABLE POLICIES
-- ============================================

-- SELECT: Super admins see all, others see own branch + main branch
CREATE POLICY "Users can view branches"
  ON branches FOR SELECT
  USING (
    -- Super admin sees all
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Users see their own branch
    id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    -- Everyone sees main branch (for dropdowns and dashboard)
    is_main = TRUE
  );

-- INSERT/UPDATE/DELETE: Only super admins
CREATE POLICY "Super admins can manage branches"
  ON branches FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

COMMENT ON POLICY "Users can view branches" ON branches IS 
  'Super admins see all branches, others see their own branch and main branch';

COMMENT ON POLICY "Super admins can manage branches" ON branches IS 
  'Only super admins can create, update, or delete branches';

-- ============================================
-- STEP 4: CUSTOMERS TABLE POLICIES (WITH BRANCH ISOLATION)
-- ============================================

-- SELECT: Users see customers from their branch only
CREATE POLICY "Users can view customers from own branch"
  ON customers FOR SELECT
  USING (
    -- Super admin sees all
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Users see customers from their branch
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    -- Users with NULL branch_id see main branch customers
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
    )
  );

-- INSERT: Users can create customers in their branch
CREATE POLICY "Users can create customers in own branch"
  ON customers FOR INSERT
  WITH CHECK (
    -- Super admin can create in any branch
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Users create in their branch
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    -- Users with NULL branch_id create in main branch
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
    )
  );

-- UPDATE: Users can update customers in their branch
CREATE POLICY "Users can update customers in own branch"
  ON customers FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
  );

COMMENT ON POLICY "Users can view customers from own branch" ON customers IS 
  'Users can only view customers from their assigned branch. Super admins see all.';

COMMENT ON POLICY "Users can create customers in own branch" ON customers IS 
  'Users can only create customers in their assigned branch. Super admins can create in any branch.';

COMMENT ON POLICY "Users can update customers in own branch" ON customers IS 
  'Users can only update customers in their assigned branch. Super admins can update any customer.';

-- ============================================
-- STEP 5: ORDERS TABLE POLICIES
-- ============================================

-- SELECT: Users see orders from their branch
CREATE POLICY "Users can view orders"
  ON orders FOR SELECT
  USING (
    -- Super admin sees all
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Users see orders from their branch
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    -- Users with NULL branch_id see main branch orders
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
    )
  );

-- INSERT: Users can create orders (FIXED: Consistent with branch_admin)
CREATE POLICY "Users can create orders"
  ON orders FOR INSERT
  WITH CHECK (
    -- Super admin can create in any branch
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Staff/Branch Admin can create if:
    (
      -- Must be the creator
      staff_id = auth.uid()
      AND (
        -- Branch matches their assigned branch
        (
          branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
          AND (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          ) IS NOT NULL
        )
        OR
        -- Or creating in main branch (for users with NULL branch_id)
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
        )
      )
    )
  );

-- UPDATE: Branch admins can update any order, staff can update own
CREATE POLICY "Users can update orders"
  ON orders FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    (
      branch_id = (
        SELECT branch_id FROM profiles
        WHERE profiles.id = auth.uid()
      )
      AND (
        -- Branch admin can update any order in their branch
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'branch_admin'
        )
        -- Or staff can update their own orders
        OR staff_id = auth.uid()
      )
    )
    OR
    -- Users with NULL branch_id can update main branch orders they created
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
      AND staff_id = auth.uid()
    )
  );

COMMENT ON POLICY "Users can view orders" ON orders IS 
  'Users can view orders from their branch. Super admins see all orders.';

COMMENT ON POLICY "Users can create orders" ON orders IS 
  'Users can create orders in their assigned branch. Super admins can create in any branch. Handles NULL branch_id for main branch.';

COMMENT ON POLICY "Users can update orders" ON orders IS 
  'Branch admins can update any order in their branch. Staff can update their own orders. Super admins can update all orders.';

-- ============================================
-- STEP 6: ORDER_ITEMS TABLE POLICIES (FIXED: Match orders policy)
-- ============================================

-- SELECT: Users see items from orders they can see
CREATE POLICY "Users can view order items"
  ON order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin sees all
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Users see items from their branch orders
        o.branch_id = (
          SELECT branch_id FROM profiles
          WHERE profiles.id = auth.uid()
        )
        OR
        -- Users with NULL branch_id see main branch items
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
        )
      )
    )
  );

-- INSERT: Users can add items to orders they can create (FIXED: Allow branch_admin)
CREATE POLICY "Users can insert order items"
  ON order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin can insert for any order
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Staff can insert for orders in their branch
        (
          o.branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
          AND (
            -- Branch admin can insert for any order in their branch
            EXISTS (
              SELECT 1 FROM profiles
              WHERE profiles.id = auth.uid()
              AND profiles.role = 'branch_admin'
            )
            -- Or staff can insert for their own orders
            OR o.staff_id = auth.uid()
          )
        )
        OR
        -- Users with NULL branch_id can insert for main branch orders
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
          AND o.staff_id = auth.uid()
        )
      )
    )
  );

-- UPDATE: Users can update items from orders they can update
CREATE POLICY "Users can update order items"
  ON order_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        (
          o.branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
          AND (
            EXISTS (
              SELECT 1 FROM profiles
              WHERE profiles.id = auth.uid()
              AND profiles.role = 'branch_admin'
            )
            OR o.staff_id = auth.uid()
          )
        )
        OR
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
          AND o.staff_id = auth.uid()
        )
      )
    )
  );

COMMENT ON POLICY "Users can view order items" ON order_items IS 
  'Users can view items from orders they have access to';

COMMENT ON POLICY "Users can insert order items" ON order_items IS 
  'Users can insert items for orders they can create. Branch admins can insert for any order in their branch.';

COMMENT ON POLICY "Users can update order items" ON order_items IS 
  'Users can update items from orders they can update';

-- ============================================
-- STEP 7: Verification
-- ============================================

-- Verification will be done by the query at the end of this file

COMMIT;

-- ============================================
-- VERIFICATION QUERY
-- ============================================
-- Run this after the migration to verify all policies are in place

SELECT 
  tablename,
  policyname,
  cmd,
  CASE 
    WHEN qual IS NOT NULL THEN '✓ Has USING'
    ELSE '✗ No USING'
  END as using_clause,
  CASE 
    WHEN with_check IS NOT NULL THEN '✓ Has WITH CHECK'
    ELSE '✗ No WITH CHECK'
  END as with_check_clause
FROM pg_policies
WHERE tablename IN ('orders', 'order_items', 'customers', 'branches', 'profiles')
ORDER BY tablename, cmd, policyname;

-- Expected output:
-- - profiles: 2 policies (SELECT, UPDATE)
-- - branches: 2 policies (SELECT, ALL)
-- - customers: 3 policies (SELECT, INSERT, UPDATE)
-- - orders: 3 policies (SELECT, INSERT, UPDATE)
-- - order_items: 3 policies (SELECT, INSERT, UPDATE)
-- Total: 13 policies
