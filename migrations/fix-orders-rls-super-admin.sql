-- ============================================
-- FIX: Allow Super Admins to View ALL Orders
-- ============================================

-- 1. Update "Staff can view orders from own branch" to include Super Admins
DROP POLICY IF EXISTS "Staff can view orders from own branch" ON orders;
CREATE POLICY "Staff can view orders"
  ON orders FOR SELECT
  USING (
    branch_id = (
      SELECT branch_id FROM profiles
      WHERE profiles.id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND role = 'super_admin'
    )
  );

-- 2. Update "Users can view order items from own branch orders" for Order Items
DROP POLICY IF EXISTS "Users can view order items from own branch orders" ON order_items;
CREATE POLICY "Users can view order items"
  ON order_items FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_items.order_id
      AND (
        orders.branch_id = (
          SELECT branch_id FROM profiles
          WHERE profiles.id = auth.uid()
        )
        OR
        EXISTS (
          SELECT 1 FROM profiles
          WHERE profiles.id = auth.uid()
          AND role = 'super_admin'
        )
      )
    )
  );
