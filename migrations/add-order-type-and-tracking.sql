-- ============================================
-- ADD ORDER TYPE AND ENHANCED TRACKING
-- ============================================
-- This migration adds order_type classification and 
-- additional tracking fields for deposits and damage fees
-- ============================================

-- Step 1: Add order_type field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'order_type'
  ) THEN
    ALTER TABLE orders
    ADD COLUMN order_type TEXT CHECK (order_type IN ('scheduled', 'active'));
    
    COMMENT ON COLUMN orders.order_type IS 'Order classification: scheduled (future) or active (ongoing)';
  END IF;
END $$;

-- Step 2: Add damage fee collected tracking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'damage_fee_collected'
  ) THEN
    ALTER TABLE orders
    ADD COLUMN damage_fee_collected DECIMAL(10,2) DEFAULT 0;
    
    COMMENT ON COLUMN orders.damage_fee_collected IS 'Total amount collected against damage fees';
  END IF;
END $$;

-- Step 3: Add computed balance fields (for caching/performance)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'deposit_balance'
  ) THEN
    ALTER TABLE orders
    ADD COLUMN deposit_balance DECIMAL(10,2) DEFAULT 0;
    
    COMMENT ON COLUMN orders.deposit_balance IS 'Current security deposit balance (collected - deductions - refunded)';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'orders' AND column_name = 'damage_fee_due'
  ) THEN
    ALTER TABLE orders
    ADD COLUMN damage_fee_due DECIMAL(10,2) DEFAULT 0;
    
    COMMENT ON COLUMN orders.damage_fee_due IS 'Outstanding damage fees to be collected (total - collected)';
  END IF;
END $$;

-- Step 4: Backfill order_type based on start_date
UPDATE orders
SET order_type = CASE
  WHEN start_date > CURRENT_DATE THEN 'scheduled'
  ELSE 'active'
END
WHERE order_type IS NULL;

-- Step 5: Set default values for new tracking fields
UPDATE orders
SET 
  damage_fee_collected = 0,
  deposit_balance = GREATEST(0, 
    COALESCE(security_deposit_amount, 0) - 
    COALESCE(security_deposit_refunded_amount, 0)
  ),
  damage_fee_due = GREATEST(0, 
    COALESCE(damage_fee_total, 0) - 
    COALESCE(damage_fee_collected, 0)
  )
WHERE damage_fee_collected IS NULL 
   OR deposit_balance IS NULL 
   OR damage_fee_due IS NULL;

-- Step 6: Create function to recalculate order balances
CREATE OR REPLACE FUNCTION recalculate_order_balances(p_order_id UUID)
RETURNS VOID AS $$
DECLARE
  v_totals RECORD;
BEGIN
  -- Get transaction totals
  SELECT * INTO v_totals FROM get_transaction_totals(p_order_id);
  
  -- Update order with calculated values
  UPDATE orders
  SET 
    deposit_balance = GREATEST(0,
      v_totals.total_deposits - 
      v_totals.total_refunds
    ),
    damage_fee_due = GREATEST(0,
      COALESCE(damage_fee_total, 0) - 
      v_totals.total_damage_collected
    ),
    damage_fee_collected = v_totals.total_damage_collected
  WHERE id = p_order_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION recalculate_order_balances IS 'Recalculate deposit and damage fee balances from transactions';

-- Step 7: Create trigger to auto-update order_type on start_date change
CREATE OR REPLACE FUNCTION update_order_type()
RETURNS TRIGGER AS $$
BEGIN
  -- Auto-set order_type based on start_date
  IF NEW.start_date > CURRENT_DATE THEN
    NEW.order_type := 'scheduled';
  ELSIF NEW.order_type IS NULL OR NEW.order_type = 'scheduled' THEN
    -- Only change to active if it was scheduled or null
    NEW.order_type := 'active';
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_order_type ON orders;
CREATE TRIGGER trigger_update_order_type
  BEFORE INSERT OR UPDATE OF start_date ON orders
  FOR EACH ROW
  EXECUTE FUNCTION update_order_type();

-- Step 8: Create indexes
CREATE INDEX IF NOT EXISTS idx_orders_order_type 
  ON orders(order_type);

CREATE INDEX IF NOT EXISTS idx_orders_deposit_balance 
  ON orders(deposit_balance) WHERE deposit_balance > 0;

CREATE INDEX IF NOT EXISTS idx_orders_damage_fee_due 
  ON orders(damage_fee_due) WHERE damage_fee_due > 0;

-- Step 9: Verification
DO $$
BEGIN
  RAISE NOTICE '✅ Order type field added';
  RAISE NOTICE '✅ Damage fee tracking added';
  RAISE NOTICE '✅ Balance fields added';
  RAISE NOTICE '✅ Order types backfilled';
  RAISE NOTICE '✅ Triggers and functions created';
  RAISE NOTICE '✅ Indexes created';
END $$;
