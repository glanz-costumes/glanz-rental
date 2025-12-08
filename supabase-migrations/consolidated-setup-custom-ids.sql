-- ============================================
-- CONSOLIDATED FIX: Custom Order ID Logic
-- Run this ENTIRE script to fix everything at once
-- ============================================

BEGIN;

-- 1. Create Sequence (if not exists) and RESTART it safely at 5000
-- This ensures we don't clash with any existing order IDs (like 1001)
CREATE SEQUENCE IF NOT EXISTS global_order_seq;
ALTER SEQUENCE global_order_seq RESTART WITH 5000;

-- 2. Create/Update the ID Generation Function
-- Logic: Prefixes based on Branch Name + Sequence Number
CREATE OR REPLACE FUNCTION generate_custom_order_id()
RETURNS TRIGGER AS $$
DECLARE
  branch_name TEXT;
  prefix TEXT;
  seq_val BIGINT;
  clean_branch_name TEXT;
BEGIN
  -- Get the branch name
  SELECT name INTO branch_name
  FROM branches
  WHERE id = NEW.branch_id;

  -- Default fallback if branch not found
  IF branch_name IS NULL THEN
    branch_name := 'Unknown';
  END IF;

  -- Determine Prefix
  IF branch_name ILIKE '%Main Rental%' OR branch_name ILIKE '%Glanz Main%' THEN
    prefix := 'GLANER';
  ELSIF branch_name ILIKE '%Irupanam%' THEN
    prefix := 'GLANIR';
  ELSIF branch_name ILIKE '%Thrippunithura%' OR branch_name ILIKE '%Tripunithura%' THEN
    prefix := 'GLANTR';
  ELSE
    -- Generic logic: GLAN + First 2 letters of branch name
    clean_branch_name := regexp_replace(upper(branch_name), '[^A-Z]', '', 'g');
    IF length(clean_branch_name) < 2 THEN
        prefix := 'GLAN' || 'XX';
    ELSE
        prefix := 'GLAN' || substring(clean_branch_name from 1 for 2);
    END IF;
  END IF;

  -- Get next sequence value from our restart point
  seq_val := nextval('global_order_seq');

  -- detailed format: PREFIX-SEQUENCE (e.g., GLANER-5000)
  NEW.invoice_number := prefix || '-' || seq_val;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Re-create the Trigger
DROP TRIGGER IF EXISTS set_invoice_number_trigger ON orders;

CREATE TRIGGER set_invoice_number_trigger
  BEFORE INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION generate_custom_order_id();

COMMIT;

-- Verification: Check current sequence value
SELECT last_value FROM global_order_seq;
