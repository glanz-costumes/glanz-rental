-- Add additional amount collected column to orders table
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS additional_amount_collected DECIMAL(10,2) DEFAULT 0;

COMMENT ON COLUMN orders.additional_amount_collected IS 'Total additional amount collected beyond security deposit when deductions exceed deposit';
