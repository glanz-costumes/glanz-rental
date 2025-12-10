-- ============================================
-- FIX: Ensure Super Admin Can View ALL Orders from ALL Branches
-- ============================================
-- This migration ensures that super_admin can view orders created by any staff
-- in any branch, while staff can only view orders from their own branch.
-- ============================================

-- Step 1: Drop all existing SELECT policies on orders to avoid conflicts
DROP POLICY IF EXISTS "Staff can view orders" ON orders;
DROP POLICY IF EXISTS "Staff can view orders from own branch" ON orders;
DROP POLICY IF EXISTS "Super admins can view all orders" ON orders;

-- Step 2: Create a single comprehensive SELECT policy for orders
-- This policy allows:
-- 1. Staff to view orders from their own branch
-- 2. Super admin to view ALL orders from ALL branches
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
  );

-- Step 3: Ensure INSERT policy allows super_admin to create orders in any branch
DROP POLICY IF EXISTS "Staff can create orders in own branch" ON orders;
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
    -- Staff can create orders in their own branch
    (
      branch_id = (
        SELECT branch_id FROM profiles
        WHERE profiles.id = auth.uid()
      )
      AND staff_id = auth.uid()
    )
  );

-- Step 4: Ensure UPDATE policy allows super_admin to update orders from any branch
DROP POLICY IF EXISTS "Staff can update orders in own branch" ON orders;
DROP POLICY IF EXISTS "Staff can update orders" ON orders;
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
  );

-- Step 5: Fix order_items SELECT policy to allow super_admin to view all items
DROP POLICY IF EXISTS "Users can view order items" ON order_items;
DROP POLICY IF EXISTS "Users can read order items for orders in their branch" ON order_items;
DROP POLICY IF EXISTS "Super admins can read all order items" ON order_items;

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
      )
    )
  );

-- Step 6: Fix order_items INSERT policy
DROP POLICY IF EXISTS "Users can insert order items for their orders" ON order_items;
DROP POLICY IF EXISTS "Users can insert order items for own branch orders" ON order_items;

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
      )
    )
  );

-- Step 7: Fix order_items UPDATE policy
DROP POLICY IF EXISTS "Users can update order items for their branch orders" ON order_items;
DROP POLICY IF EXISTS "Users can update order items for own branch orders" ON order_items;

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
      )
    )
  );

-- Verification: Check policies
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
ORDER BY tablename, policyname;
