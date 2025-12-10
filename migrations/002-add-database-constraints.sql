-- ============================================
-- ADD DATABASE CONSTRAINTS
-- Adds validation constraints to prevent invalid data
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================
-- IMPORTANT: This may fail if you have existing invalid data
-- Run audit-current-database-state.sql first to check for issues
-- ============================================

BEGIN;

-- ============================================
-- ORDERS TABLE CONSTRAINTS
-- ============================================

-- Date range validation: end_date must be >= start_date
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_date_range_check;
  ALTER TABLE orders ADD CONSTRAINT orders_date_range_check 
    CHECK (end_date >= start_date);
  RAISE NOTICE '✓ Added constraint: end_date >= start_date';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add date range constraint - existing data violates it. Fix invalid dates first.';
    RAISE;
END $$;

-- Total amount must be positive
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_total_amount_check;
  ALTER TABLE orders ADD CONSTRAINT orders_total_amount_check 
    CHECK (total_amount > 0);
  RAISE NOTICE '✓ Added constraint: total_amount > 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add total_amount constraint - existing data violates it. Fix invalid amounts first.';
    RAISE;
END $$;

-- Subtotal must be non-negative
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_subtotal_check;
  ALTER TABLE orders ADD CONSTRAINT orders_subtotal_check 
    CHECK (subtotal >= 0);
  RAISE NOTICE '✓ Added constraint: subtotal >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add subtotal constraint - existing data violates it.';
    RAISE;
END $$;

-- GST amount must be non-negative
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_gst_amount_check;
  ALTER TABLE orders ADD CONSTRAINT orders_gst_amount_check 
    CHECK (gst_amount IS NULL OR gst_amount >= 0);
  RAISE NOTICE '✓ Added constraint: gst_amount >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add gst_amount constraint - existing data violates it.';
    RAISE;
END $$;

-- Late fee must be non-negative
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_late_fee_check;
  ALTER TABLE orders ADD CONSTRAINT orders_late_fee_check 
    CHECK (late_fee IS NULL OR late_fee >= 0);
  RAISE NOTICE '✓ Added constraint: late_fee >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add late_fee constraint - existing data violates it.';
    RAISE;
END $$;

-- Damage fee total must be non-negative
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_damage_fee_check;
  ALTER TABLE orders ADD CONSTRAINT orders_damage_fee_check 
    CHECK (damage_fee_total IS NULL OR damage_fee_total >= 0);
  RAISE NOTICE '✓ Added constraint: damage_fee_total >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add damage_fee constraint - existing data violates it.';
    RAISE;
END $$;

-- Security deposit must be non-negative
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_security_deposit_check;
  ALTER TABLE orders ADD CONSTRAINT orders_security_deposit_check 
    CHECK (security_deposit_amount IS NULL OR security_deposit_amount >= 0);
  RAISE NOTICE '✓ Added constraint: security_deposit_amount >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add security_deposit constraint - existing data violates it.';
    RAISE;
END $$;

-- Status must be valid
DO $$
BEGIN
  ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
  ALTER TABLE orders ADD CONSTRAINT orders_status_check 
    CHECK (status IN ('active', 'scheduled', 'completed', 'cancelled', 'flagged'));
  RAISE NOTICE '✓ Added constraint: status must be valid';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add status constraint - existing data has invalid status values.';
    RAISE;
END $$;

-- ============================================
-- ORDER_ITEMS TABLE CONSTRAINTS
-- ============================================

-- Quantity must be positive
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_quantity_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_quantity_check 
    CHECK (quantity > 0);
  RAISE NOTICE '✓ Added constraint: quantity > 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add quantity constraint - existing data violates it.';
    RAISE;
END $$;

-- Price per day must be positive
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_price_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_price_check 
    CHECK (price_per_day > 0);
  RAISE NOTICE '✓ Added constraint: price_per_day > 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add price constraint - existing data violates it.';
    RAISE;
END $$;

-- Days must be positive
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_days_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_days_check 
    CHECK (days > 0);
  RAISE NOTICE '✓ Added constraint: days > 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add days constraint - existing data violates it.';
    RAISE;
END $$;

-- Line total must be positive
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_line_total_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_line_total_check 
    CHECK (line_total > 0);
  RAISE NOTICE '✓ Added constraint: line_total > 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add line_total constraint - existing data violates it.';
    RAISE;
END $$;

-- Returned quantity must be <= original quantity
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_returned_quantity_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_returned_quantity_check 
    CHECK (returned_quantity IS NULL OR (returned_quantity >= 0 AND returned_quantity <= quantity));
  RAISE NOTICE '✓ Added constraint: returned_quantity >= 0 AND returned_quantity <= quantity';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add returned_quantity constraint - existing data violates it.';
    RAISE;
END $$;

-- Damage fee must be non-negative
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_damage_fee_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_damage_fee_check 
    CHECK (damage_fee IS NULL OR damage_fee >= 0);
  RAISE NOTICE '✓ Added constraint: damage_fee >= 0';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add damage_fee constraint - existing data violates it.';
    RAISE;
END $$;

-- Product name must not be empty
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_product_name_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_product_name_check 
    CHECK (product_name IS NOT NULL AND TRIM(product_name) != '');
  RAISE NOTICE '✓ Added constraint: product_name not empty';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add product_name constraint - existing data has empty names.';
    RAISE;
END $$;

-- Return status must be valid
DO $$
BEGIN
  ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_return_status_check;
  ALTER TABLE order_items ADD CONSTRAINT order_items_return_status_check 
    CHECK (return_status IS NULL OR return_status IN ('returned', 'missing', 'not_yet_returned'));
  RAISE NOTICE '✓ Added constraint: return_status must be valid';
EXCEPTION
  WHEN check_violation THEN
    RAISE WARNING '✗ Cannot add return_status constraint - existing data has invalid values.';
    RAISE;
END $$;

COMMIT;

-- ============================================
-- VERIFICATION QUERY
-- ============================================
-- Run this to verify all constraints were added

SELECT 
  conrelid::regclass as table_name,
  conname as constraint_name,
  pg_get_constraintdef(oid) as definition
FROM pg_constraint 
WHERE conrelid IN ('orders'::regclass, 'order_items'::regclass)
  AND contype = 'c' -- CHECK constraints only
ORDER BY conrelid::regclass, conname;

-- Expected constraints:
-- ORDERS (8):
--   - orders_date_range_check
--   - orders_total_amount_check
--   - orders_subtotal_check
--   - orders_gst_amount_check
--   - orders_late_fee_check
--   - orders_damage_fee_check
--   - orders_security_deposit_check
--   - orders_status_check
--
-- ORDER_ITEMS (8):
--   - order_items_quantity_check
--   - order_items_price_check
--   - order_items_days_check
--   - order_items_line_total_check
--   - order_items_returned_quantity_check
--   - order_items_damage_fee_check
--   - order_items_product_name_check
--   - order_items_return_status_check
