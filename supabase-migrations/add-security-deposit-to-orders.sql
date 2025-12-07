-- ============================================
-- ADD SECURITY DEPOSIT COLUMNS TO ORDERS TABLE
-- ============================================
-- Run this migration in your Supabase SQL Editor
-- ============================================

-- Add security deposit columns to orders table
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS security_deposit_amount DECIMAL(10,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS security_deposit_collected BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS security_deposit_refunded BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS security_deposit_refund_date TIMESTAMP WITH TIME ZONE;

-- Add comments for documentation
COMMENT ON COLUMN orders.security_deposit_amount IS 'Security deposit amount for this order (0 if no deposit)';
COMMENT ON COLUMN orders.security_deposit_collected IS 'Whether deposit has been collected from customer';
COMMENT ON COLUMN orders.security_deposit_refunded IS 'Whether deposit has been refunded to customer';
COMMENT ON COLUMN orders.security_deposit_refund_date IS 'Timestamp when the deposit was refunded';

-- Create index for finding orders with pending deposits
CREATE INDEX IF NOT EXISTS idx_orders_pending_deposits 
ON orders(security_deposit_collected, security_deposit_refunded) 
WHERE security_deposit_amount > 0 AND security_deposit_collected = TRUE AND security_deposit_refunded = FALSE;
