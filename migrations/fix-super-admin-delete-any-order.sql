-- ============================================
-- FIX: Allow Super Admin to Delete ANY Order
-- ============================================
-- This migration updates the delete policy to allow super admins
-- to delete orders of ANY status (active, scheduled, etc.)
--
-- Security: Only super_admin role can delete orders
-- Business Rule: Super admin can delete any order regardless of status
-- ============================================

-- 1. Drop existing delete policies
DROP POLICY IF EXISTS "Super admins can delete orders" ON orders;
DROP POLICY IF EXISTS "Super admins can delete order items" ON order_items;

-- 2. Create updated DELETE policy for super admins
-- Super admin can delete ANY order regardless of status
CREATE POLICY "Super admins can delete orders"
  ON orders FOR DELETE
  USING (
    -- Must be super admin - can delete any order
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- 3. Updated DELETE policy for order_items
-- When order is deleted, order_items should also be deleted
CREATE POLICY "Super admins can delete order items"
  ON order_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- ============================================
-- VERIFICATION: Run these queries to verify
-- ============================================
-- Check if policies exist:
-- SELECT * FROM pg_policies WHERE tablename = 'orders' AND cmd = 'DELETE';
-- SELECT * FROM pg_policies WHERE tablename = 'order_items' AND cmd = 'DELETE';
