-- Migration: Add discount_amount column to orders table
-- This allows applying discounts when returning items

-- Add discount_amount column
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(10, 2) DEFAULT 0;

-- Add comment for documentation
COMMENT ON COLUMN orders.discount_amount IS 'Discount amount applied during return process';

