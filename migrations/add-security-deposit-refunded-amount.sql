-- Add partial refund tracking column to orders table
-- This allows tracking cumulative refund amounts for partial refunds

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS security_deposit_refunded_amount DECIMAL(10,2) DEFAULT 0;

-- Add comment for documentation
COMMENT ON COLUMN orders.security_deposit_refunded_amount IS 'Total amount refunded so far (supports partial refunds)';

-- Update existing orders to set refunded_amount = deposit_amount if already fully refunded
UPDATE orders 
SET security_deposit_refunded_amount = security_deposit_amount
WHERE security_deposit_refunded = TRUE 
  AND security_deposit_refunded_amount = 0
  AND security_deposit_amount > 0;
