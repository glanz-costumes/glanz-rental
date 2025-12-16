-- ============================================
-- ADD: DELETE Policy for Orders (Super Admin Only)
-- ============================================
-- This migration adds the ability for super admins to delete
-- completed, flagged, or partially_returned orders.
--
-- Security: Only super_admin role can delete orders
-- Business Rule: Only orders with completed/flagged/partially_returned status
-- ============================================

-- 1. Drop existing delete policy if it exists
DROP POLICY IF EXISTS "Super admins can delete orders" ON orders;

-- 2. Create DELETE policy for super admins
-- Only super_admin can delete completed/flagged/partially_returned orders
CREATE POLICY "Super admins can delete orders"
  ON orders FOR DELETE
  USING (
    -- Must be super admin
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    AND
    -- Only completed, flagged, partially_returned, or cancelled orders can be deleted
    status IN ('completed', 'flagged', 'partially_returned', 'cancelled')
  );

-- 3. Also need DELETE policy for order_items (cascaded via foreign key)
-- When order is deleted, order_items should also be deleted
DROP POLICY IF EXISTS "Super admins can delete order items" ON order_items;

CREATE POLICY "Super admins can delete order items"
  ON order_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
      AND orders.status IN ('completed', 'flagged', 'partially_returned', 'cancelled')
      AND EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role = 'super_admin'
      )
    )
  );

-- ============================================
-- VERIFICATION: Run these queries to verify
-- ============================================
-- Check if policies exist:
-- SELECT * FROM pg_policies WHERE tablename = 'orders' AND cmd = 'DELETE';
-- SELECT * FROM pg_policies WHERE tablename = 'order_items' AND cmd = 'DELETE';
