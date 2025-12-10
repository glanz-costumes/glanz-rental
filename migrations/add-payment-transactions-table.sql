-- ============================================
-- ADD PAYMENT TRANSACTIONS TABLE
-- ============================================
-- This migration creates a comprehensive transaction tracking system
-- for all deposit, refund, and damage fee operations
-- ============================================

-- Step 1: Create payment transactions table
CREATE TABLE IF NOT EXISTS order_payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'deposit_collect',    -- Initial deposit collection
    'deposit_refund',     -- Refund to customer
    'damage_fee',         -- Damage fee added
    'damage_collect',     -- Payment against damage fee
    'rental_payment',     -- Direct rental payment (no deposit case)
    'adjustment'          -- Manual adjustment
  )),
  amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
  method TEXT,          -- 'cash', 'upi', 'card', 'bank_transfer', etc.
  reference TEXT,       -- Transaction reference/receipt number
  notes TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Step 2: Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_transactions_order_id 
  ON order_payment_transactions(order_id);

CREATE INDEX IF NOT EXISTS idx_transactions_type 
  ON order_payment_transactions(type);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at 
  ON order_payment_transactions(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transactions_order_type 
  ON order_payment_transactions(order_id, type);

-- Step 3: Add comments for documentation
COMMENT ON TABLE order_payment_transactions IS 'Complete audit trail of all payment-related transactions for orders';
COMMENT ON COLUMN order_payment_transactions.type IS 'Type of transaction: deposit_collect, deposit_refund, damage_fee, damage_collect, rental_payment, adjustment';
COMMENT ON COLUMN order_payment_transactions.amount IS 'Transaction amount (always positive, type indicates direction)';
COMMENT ON COLUMN order_payment_transactions.method IS 'Payment method: cash, upi, card, bank_transfer, etc.';
COMMENT ON COLUMN order_payment_transactions.reference IS 'External reference number (receipt, UPI ID, etc.)';
COMMENT ON COLUMN order_payment_transactions.created_by IS 'User who recorded this transaction';

-- Step 4: Enable RLS
ALTER TABLE order_payment_transactions ENABLE ROW LEVEL SECURITY;

-- Step 5: RLS Policies
-- Users can view transactions for orders in their branch
DROP POLICY IF EXISTS "Users can view transactions for own branch orders" 
  ON order_payment_transactions;
CREATE POLICY "Users can view transactions for own branch orders"
  ON order_payment_transactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM orders o
      INNER JOIN profiles p ON p.id = auth.uid()
      WHERE o.id = order_payment_transactions.order_id
        AND (
          p.role = 'super_admin'
          OR o.branch_id = p.branch_id
        )
    )
  );

-- Users can insert transactions for orders in their branch
DROP POLICY IF EXISTS "Users can insert transactions for own branch orders" 
  ON order_payment_transactions;
CREATE POLICY "Users can insert transactions for own branch orders"
  ON order_payment_transactions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM orders o
      INNER JOIN profiles p ON p.id = auth.uid()
      WHERE o.id = order_payment_transactions.order_id
        AND (
          p.role = 'super_admin'
          OR o.branch_id = p.branch_id
        )
    )
    AND created_by = auth.uid()
  );

-- Step 6: Create helper function to get transaction totals
CREATE OR REPLACE FUNCTION get_transaction_totals(p_order_id UUID)
RETURNS TABLE (
  total_deposits DECIMAL(10,2),
  total_refunds DECIMAL(10,2),
  total_damage_fees DECIMAL(10,2),
  total_damage_collected DECIMAL(10,2),
  total_rental_payments DECIMAL(10,2)
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(SUM(CASE WHEN type = 'deposit_collect' THEN amount ELSE 0 END), 0) as total_deposits,
    COALESCE(SUM(CASE WHEN type = 'deposit_refund' THEN amount ELSE 0 END), 0) as total_refunds,
    COALESCE(SUM(CASE WHEN type = 'damage_fee' THEN amount ELSE 0 END), 0) as total_damage_fees,
    COALESCE(SUM(CASE WHEN type = 'damage_collect' THEN amount ELSE 0 END), 0) as total_damage_collected,
    COALESCE(SUM(CASE WHEN type = 'rental_payment' THEN amount ELSE 0 END), 0) as total_rental_payments
  FROM order_payment_transactions
  WHERE order_id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION get_transaction_totals IS 'Calculate totals for all transaction types for an order';

-- Step 7: Verification
DO $$
BEGIN
  RAISE NOTICE '✅ Payment transactions table created successfully';
  RAISE NOTICE '✅ Indexes created';
  RAISE NOTICE '✅ RLS policies applied';
  RAISE NOTICE '✅ Helper functions created';
END $$;
