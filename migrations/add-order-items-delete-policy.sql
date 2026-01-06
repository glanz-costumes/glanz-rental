-- ============================================
-- ADD: DELETE Policy for Order Items
-- ============================================
-- This migration adds the ability for users to delete order_items
-- when editing orders (e.g., scheduled orders).
--
-- The policy matches the UPDATE policy logic:
-- - Super admin can delete items from any order
-- - Branch admin can delete items from orders in their branch
-- - Staff can delete items from their own orders
-- - Users with NULL branch_id can delete items from main branch orders they created
-- ============================================

-- Drop existing delete policy if it exists (except the super admin one for completed orders)
DROP POLICY IF EXISTS "Users can delete order items when editing orders" ON order_items;

-- Create DELETE policy for order_items when editing orders
-- This allows users to delete items from orders they can update
CREATE POLICY "Users can delete order items when editing orders"
  ON order_items FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      WHERE o.id = order_items.order_id
      AND (
        -- Super admin can delete items from any order
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND profiles.role = 'super_admin'
        )
        OR
        -- Staff can delete items from orders in their branch
        (
          o.branch_id = (
            SELECT branch_id FROM profiles
            WHERE profiles.id = auth.uid()
          )
          AND (
            -- Branch admin can delete items from any order in their branch
            EXISTS (
              SELECT 1 FROM profiles
              WHERE profiles.id = auth.uid()
              AND profiles.role = 'branch_admin'
            )
            -- Or staff can delete items from their own orders
            OR o.staff_id = auth.uid()
          )
        )
        OR
        -- Users with NULL branch_id can delete items from main branch orders they created
        (
          (SELECT branch_id FROM profiles WHERE profiles.id = auth.uid()) IS NULL
          AND o.branch_id IN (SELECT id FROM branches WHERE is_main = TRUE)
          AND o.staff_id = auth.uid()
        )
      )
    )
  );

-- Add comment
COMMENT ON POLICY "Users can delete order items when editing orders" ON order_items IS 
  'Users can delete items from orders they can update. Matches UPDATE policy logic.';

-- ============================================
-- VERIFICATION: Run these queries to verify
-- ============================================
-- Check if policy exists:
-- SELECT * FROM pg_policies WHERE tablename = 'order_items' AND cmd = 'DELETE';

