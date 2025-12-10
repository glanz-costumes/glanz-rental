-- ============================================
-- DATABASE AUDIT SCRIPT
-- Run this in Supabase SQL Editor to audit current state
-- ============================================

-- ============================================
-- PART 1: Check Current RLS Policies
-- ============================================

SELECT 
  '=== CURRENT RLS POLICIES ===' as section;

SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  CASE 
    WHEN qual IS NOT NULL THEN 'Has USING clause'
    ELSE 'No USING clause'
  END as using_clause,
  CASE 
    WHEN with_check IS NOT NULL THEN 'Has WITH CHECK clause'
    ELSE 'No WITH CHECK clause'
  END as with_check_clause
FROM pg_policies
WHERE tablename IN ('orders', 'order_items', 'customers', 'branches', 'profiles')
ORDER BY tablename, cmd, policyname;

-- ============================================
-- PART 2: Check for Data Integrity Issues
-- ============================================

SELECT 
  '=== DATA INTEGRITY ISSUES ===' as section;

-- Check for invalid date ranges
SELECT 
  'Invalid Date Ranges' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE end_date < start_date) as affected_order_ids
FROM orders
WHERE end_date < start_date;

-- Check for invalid returned quantities
SELECT 
  'Invalid Returned Quantities' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE returned_quantity > quantity) as affected_item_ids
FROM order_items
WHERE returned_quantity IS NOT NULL 
  AND returned_quantity > quantity;

-- Check for negative or zero amounts
SELECT 
  'Negative/Zero Total Amounts' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE total_amount <= 0) as affected_order_ids
FROM orders
WHERE total_amount <= 0;

-- Check for negative late fees
SELECT 
  'Negative Late Fees' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE late_fee < 0) as affected_order_ids
FROM orders
WHERE late_fee IS NOT NULL AND late_fee < 0;

-- Check for negative damage fees
SELECT 
  'Negative Damage Fees' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE damage_fee < 0) as affected_item_ids
FROM order_items
WHERE damage_fee IS NOT NULL AND damage_fee < 0;

-- Check for zero or negative quantities
SELECT 
  'Invalid Quantities' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE quantity <= 0) as affected_item_ids
FROM order_items
WHERE quantity <= 0;

-- Check for zero or negative prices
SELECT 
  'Invalid Prices' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE price_per_day <= 0) as affected_item_ids
FROM order_items
WHERE price_per_day <= 0;

-- Check for empty product names
SELECT 
  'Empty Product Names' as issue_type,
  COUNT(*) as count,
  ARRAY_AGG(id) FILTER (WHERE product_name IS NULL OR TRIM(product_name) = '') as affected_item_ids
FROM order_items
WHERE product_name IS NULL OR TRIM(product_name) = '';

-- ============================================
-- PART 3: Check Current Constraints
-- ============================================

SELECT 
  '=== CURRENT DATABASE CONSTRAINTS ===' as section;

SELECT 
  conname as constraint_name,
  conrelid::regclass as table_name,
  pg_get_constraintdef(oid) as definition
FROM pg_constraint 
WHERE conrelid IN ('orders'::regclass, 'order_items'::regclass, 'customers'::regclass)
  AND contype = 'c' -- CHECK constraints only
ORDER BY conrelid::regclass, conname;

-- ============================================
-- PART 4: Check Table Columns
-- ============================================

SELECT 
  '=== TABLE COLUMNS ===' as section;

-- Orders table columns
SELECT 
  'orders' as table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'orders'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- Order items table columns
SELECT 
  'order_items' as table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'order_items'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- Customers table columns
SELECT 
  'customers' as table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'customers'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- ============================================
-- PART 5: Check Indexes
-- ============================================

SELECT 
  '=== CURRENT INDEXES ===' as section;

SELECT 
  schemaname,
  tablename,
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename IN ('orders', 'order_items', 'customers', 'branches', 'profiles')
  AND schemaname = 'public'
ORDER BY tablename, indexname;

-- ============================================
-- PART 6: Check for Orphaned Records
-- ============================================

SELECT 
  '=== ORPHANED RECORDS ===' as section;

-- Orders without customers
SELECT 
  'Orders without customers' as issue_type,
  COUNT(*) as count
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM customers c WHERE c.id = o.customer_id);

-- Orders without branches
SELECT 
  'Orders without branches' as issue_type,
  COUNT(*) as count
FROM orders o
WHERE NOT EXISTS (SELECT 1 FROM branches b WHERE b.id = o.branch_id);

-- Order items without orders
SELECT 
  'Order items without orders' as issue_type,
  COUNT(*) as count
FROM order_items oi
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = oi.order_id);

-- ============================================
-- PART 7: Statistics
-- ============================================

SELECT 
  '=== DATABASE STATISTICS ===' as section;

SELECT 
  'Total Orders' as metric,
  COUNT(*) as value
FROM orders
UNION ALL
SELECT 
  'Total Order Items' as metric,
  COUNT(*) as value
FROM order_items
UNION ALL
SELECT 
  'Total Customers' as metric,
  COUNT(*) as value
FROM customers
UNION ALL
SELECT 
  'Total Branches' as metric,
  COUNT(*) as value
FROM branches
UNION ALL
SELECT 
  'Total Profiles' as metric,
  COUNT(*) as value
FROM profiles;

-- Order status breakdown
SELECT 
  'Orders by Status: ' || status as metric,
  COUNT(*) as value
FROM orders
GROUP BY status
ORDER BY status;

-- ============================================
-- SAVE RESULTS
-- ============================================
-- Copy all results and save to: current_database_state.txt
-- This will be used for comparison after fixes
