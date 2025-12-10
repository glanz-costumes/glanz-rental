-- ============================================
-- MIGRATION: Custom Order ID (Invoice Number) Logic
-- implements prefixes based on Branch Name
-- ============================================

BEGIN;

-- 1. Create a sequence for the numeric part of the ID
-- We start at 1001 to have a nice starting number
CREATE SEQUENCE IF NOT EXISTS global_order_seq START 1001;

-- 2. Create the function to generate the ID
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

  -- Default fallback if branch not found (shouldn't happen due to FK)
  IF branch_name IS NULL THEN
    branch_name := 'Unknown';
  END IF;

  -- Determine Prefix based on Branch Name
  -- Logic: 
  -- Glanz Main Rental -> GLANER
  -- Irupanam -> GLANIR
  -- Thrippunithura -> GLANTR
  -- Others -> GLAN + First 2 letters of branch name (upper case)
  
  IF branch_name ILIKE '%Main Rental%' OR branch_name ILIKE '%Glanz Main%' THEN
    prefix := 'GLANER';
  ELSIF branch_name ILIKE '%Irupanam%' THEN
    prefix := 'GLANIR';
  ELSIF branch_name ILIKE '%Thrippunithura%' OR branch_name ILIKE '%Tripunithura%' THEN
    prefix := 'GLANTR';
  ELSE
    -- Generic logic: GLAN + First 2 letters of branch name
    -- Remove spaces and special chars for safety? Just taking first 2 chars seems safe enough for now.
    clean_branch_name := regexp_replace(upper(branch_name), '[^A-Z]', '', 'g');
    IF length(clean_branch_name) < 2 THEN
        prefix := 'GLAN' || 'XX'; -- Fallback if name is too short
    ELSE
        prefix := 'GLAN' || substring(clean_branch_name from 1 for 2);
    END IF;
  END IF;

  -- Get next sequence value
  seq_val := nextval('global_order_seq');

  -- detailed format: PREFIX-SEQUENCE (e.g., GLANER-1001)
  NEW.invoice_number := prefix || '-' || seq_val;
  
  -- Also set order_number if it exists in the table structure (based on previous error it might not, but good to have if we strictly need "order_number" vs "invoice_number")
  -- The user asked for "order id or order number ... sequence ... in their invoice"
  -- We are using invoice_number as the main field.

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Create the Trigger
DROP TRIGGER IF EXISTS set_invoice_number_trigger ON orders;

CREATE TRIGGER set_invoice_number_trigger
  BEFORE INSERT ON orders
  FOR EACH ROW
  EXECUTE FUNCTION generate_custom_order_id();

COMMIT;

-- Verification
SELECT 'Custom Order ID logic applied successfully' as result;
