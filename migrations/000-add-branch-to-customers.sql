-- ============================================
-- ADD BRANCH_ID TO CUSTOMERS TABLE
-- This must be run BEFORE 001-consolidated-rls-policies-final.sql
-- ============================================

BEGIN;

-- Add branch_id column to customers table
ALTER TABLE customers 
ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES branches(id) ON DELETE SET NULL;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_customers_branch_id ON customers(branch_id);

-- Migrate existing customers to main branch
-- This ensures all existing customers are assigned to a branch
UPDATE customers 
SET branch_id = (SELECT id FROM branches WHERE is_main = TRUE LIMIT 1)
WHERE branch_id IS NULL;

COMMIT;

-- Verification
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'customers'
  AND column_name = 'branch_id';

-- Expected: One row showing branch_id column exists
