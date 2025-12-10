-- ============================================
-- COMPREHENSIVE FIX: Orders RLS Policies for INSERT Operations
-- ============================================
-- This migration fixes all RLS policies for orders and order_items tables
-- to ensure proper order creation for all user roles
-- ============================================

-- ============================================
-- PART 1: Fix Orders INSERT Policy
-- ============================================
-- The issue: Current policy fails when:
-- 1. User's profile.branch_id is NULL
-- 2. User tries to create order in main branch
-- 3. branch_admin role not properly handled
-- ============================================

-- Step 1: Drop all existing INSERT policies on orders
DROP POLICY IF EXISTS "Users can create orders" ON orders;
DROP POLICY IF EXISTS "Staff can create orders in own branch" ON orders;
DROP POLICY IF EXISTS "Staff can create orders" ON orders;

-- Step 2: Create comprehensive INSERT policy for orders
CREATE POLICY "Users can create orders"
  ON orders FOR INSERT
  WITH CHECK (
    -- Super admin can create orders in any branch
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Staff/Branch Admin can create orders if:
    (
      staff_id = auth.uid() -- Must be the creator
      AND (
        -- Option 1: Branch matches their assigned branch (if branch_id is set)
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
        -- Option 2: Branch is the main branch (for users without branch_id or creating in main branch)
        branch_id IN (
          SELECT id FROM branches WHERE is_main = TRUE
        )
        OR
        -- Option 3: User is branch_admin creating in their assigned branch
        (
          EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'branch_admin'
          )
          AND branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
        )
      )
    )
  );

-- ============================================
-- PART 2: Fix Orders SELECT Policy (if needed)
-- ============================================
-- Ensure SELECT policy allows viewing orders properly
-- ============================================

-- Drop existing SELECT policies
DROP POLICY IF EXISTS "Users can view orders" ON orders;
DROP POLICY IF EXISTS "Staff can view orders" ON orders;
DROP POLICY IF EXISTS "Staff can view orders from own branch" ON orders;
DROP POLICY IF EXISTS "Super admins can view all orders" ON orders;

-- Create comprehensive SELECT policy
CREATE POLICY "Users can view orders"
  ON orders FOR SELECT
  USING (
    -- Super admin can view all orders
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Staff can view orders from their own branch
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    -- Users can view orders from main branch (if their branch_id is NULL)
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
    )
  );

-- ============================================
-- PART 3: Fix Orders UPDATE Policy
-- ============================================
-- Ensure UPDATE policy allows proper order updates
-- ============================================

-- Drop existing UPDATE policies
DROP POLICY IF EXISTS "Users can update orders" ON orders;
DROP POLICY IF EXISTS "Staff can update orders in own branch" ON orders;
DROP POLICY IF EXISTS "Staff can update orders" ON orders;

-- Create comprehensive UPDATE policy
CREATE POLICY "Users can update orders"
  ON orders FOR UPDATE
  USING (
    -- Super admin can update all orders
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Staff can update orders from their own branch
    (
      branch_id = (
        SELECT branch_id FROM profiles
        WHERE profiles.id = auth.uid()
      )
      AND (
        -- Branch admin or super admin can update any order in their branch
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role IN ('super_admin', 'branch_admin')
        )
        -- Or the order creator can update their own order
        OR staff_id = auth.uid()
      )
    )
    OR
    -- Users can update orders from main branch (if their branch_id is NULL)
    (
      (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
      AND branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
      AND staff_id = auth.uid()
    )
  );

-- ============================================
-- PART 4: Fix Order Items INSERT Policy
-- ============================================
-- Ensure order_items can be inserted when creating orders
-- ============================================

-- Drop existing INSERT policies on order_items
DROP POLICY IF EXISTS "Users can insert order items" ON order_items;
DROP POLICY IF EXISTS "Users can insert order items for their orders" ON order_items;
DROP POLICY IF EXISTS "Users can insert order items for own branch orders" ON order_items;

-- Create comprehensive INSERT policy for order_items
CREATE POLICY "Users can insert order items"
  ON order_items FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin can insert items for any order
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Staff can insert items for orders in their branch
        (
          o.branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
          AND o.staff_id = auth.uid() -- Only the creator can add items
        )
        OR
        -- Users can insert items for orders in main branch (if their branch_id is NULL)
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
          AND o.staff_id = auth.uid()
        )
      )
    )
  );

-- ============================================
-- PART 5: Fix Order Items SELECT Policy
-- ============================================
-- Ensure order_items can be viewed properly
-- ============================================

-- Drop existing SELECT policies on order_items
DROP POLICY IF EXISTS "Users can view order items" ON order_items;
DROP POLICY IF EXISTS "Users can read order items for orders in their branch" ON order_items;
DROP POLICY IF EXISTS "Super admins can read all order items" ON order_items;

-- Create comprehensive SELECT policy for order_items
CREATE POLICY "Users can view order items"
  ON order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin can view items from all orders
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Staff can view items from orders in their branch
        o.branch_id = (
          SELECT branch_id FROM profiles
          WHERE profiles.id = auth.uid()
        )
        OR
        -- Users can view items from orders in main branch (if their branch_id is NULL)
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
        )
      )
    )
  );

-- ============================================
-- PART 6: Fix Order Items UPDATE Policy
-- ============================================
-- Ensure order_items can be updated properly
-- ============================================

-- Drop existing UPDATE policies on order_items
DROP POLICY IF EXISTS "Users can update order items" ON order_items;
DROP POLICY IF EXISTS "Users can update order items for their branch orders" ON order_items;
DROP POLICY IF EXISTS "Users can update order items for own branch orders" ON order_items;

-- Create comprehensive UPDATE policy for order_items
CREATE POLICY "Users can update order items"
  ON order_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin can update items for any order
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Staff can update items for orders in their branch
        o.branch_id = (
          SELECT branch_id FROM profiles
          WHERE profiles.id = auth.uid()
        )
        OR
        -- Users can update items for orders in main branch (if their branch_id is NULL)
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
        )
      )
    )
  );

-- ============================================
-- PART 7: Verification
-- ============================================
-- Check all policies were created correctly
-- ============================================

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
WHERE tablename IN ('orders', 'order_items')
ORDER BY tablename, cmd, policyname;

-- ============================================
-- PART 8: Add Comments
-- ============================================
-- Document the policies
-- ============================================

COMMENT ON POLICY "Users can create orders" ON orders IS 
'Allows users to create orders: super_admin in any branch, staff/branch_admin in their assigned branch or main branch.';

COMMENT ON POLICY "Users can view orders" ON orders IS 
'Allows users to view orders: super_admin all orders, staff orders from their branch or main branch.';

COMMENT ON POLICY "Users can update orders" ON orders IS 
'Allows users to update orders: super_admin all orders, staff/branch_admin orders from their branch.';

COMMENT ON POLICY "Users can insert order items" ON order_items IS 
'Allows users to insert order items when creating orders. Must match order creation permissions.';

COMMENT ON POLICY "Users can view order items" ON order_items IS 
'Allows users to view order items. Must match order view permissions.';

COMMENT ON POLICY "Users can update order items" ON order_items IS 
'Allows users to update order items. Must match order update permissions.';
