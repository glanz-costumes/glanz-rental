-- ============================================
-- AUTO-DELETE OLD ORDERS SETTING
-- Adds setting to companies table for auto-deleting old orders
-- Run this in Supabase SQL Editor
-- ============================================

BEGIN;

-- Add auto_delete_old_orders setting to companies table
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS auto_delete_old_orders BOOLEAN DEFAULT false;

-- Add comment for documentation
COMMENT ON COLUMN companies.auto_delete_old_orders IS 
  'When enabled, orders older than 30 days that are completed/flagged/partially_returned will be auto-deleted';

COMMIT;

-- Verify the column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'companies' 
AND column_name = 'auto_delete_old_orders';
