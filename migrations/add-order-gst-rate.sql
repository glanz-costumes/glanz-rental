-- ============================================
-- ADD CUSTOM GST RATE TO ORDERS TABLE
-- Updates orders table and create_order_with_items RPC
-- Run this script in your Supabase SQL Editor
-- ============================================

BEGIN;

-- 1. Add gst_rate column to orders table if it doesn't exist
ALTER TABLE orders ADD COLUMN IF NOT EXISTS gst_rate NUMERIC(5, 2);

-- Comment on column for clarity
COMMENT ON COLUMN orders.gst_rate IS 'Custom GST rate percentage for this specific order (e.g. 3.00, 5.00, 12.00, 18.00)';

-- 2. Drop existing create_order_with_items function (overloaded signatures need to be clean)
DROP FUNCTION IF EXISTS create_order_with_items(
  UUID, UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC,
  TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  NUMERIC, BOOLEAN, TEXT, JSONB
);

DROP FUNCTION IF EXISTS create_order_with_items(
  UUID, UUID, UUID, TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC,
  TIMESTAMP WITH TIME ZONE, TIMESTAMP WITH TIME ZONE,
  NUMERIC, BOOLEAN, TEXT, JSONB, NUMERIC
);

-- 3. Re-create transactional order creation function with optional custom gst_rate parameter
CREATE OR REPLACE FUNCTION create_order_with_items(
  p_customer_id UUID,
  p_branch_id UUID,
  p_staff_id UUID,
  p_invoice_number TEXT,
  p_status TEXT,
  p_total_amount NUMERIC,
  p_subtotal NUMERIC,
  p_gst_amount NUMERIC,
  p_start_date TIMESTAMP WITH TIME ZONE,
  p_end_date TIMESTAMP WITH TIME ZONE,
  p_security_deposit_amount NUMERIC,
  p_security_deposit_collected BOOLEAN,
  p_notes TEXT,
  p_items JSONB,
  p_gst_rate NUMERIC DEFAULT NULL
) RETURNS TABLE (
  order_id UUID,
  order_invoice_number TEXT,
  items_created INTEGER
) AS $$
DECLARE
  v_order_id UUID;
  v_item JSONB;
  v_items_count INTEGER := 0;
BEGIN
  -- Validate inputs
  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'customer_id cannot be null';
  END IF;
  
  IF p_branch_id IS NULL THEN
    RAISE EXCEPTION 'branch_id cannot be null';
  END IF;
  
  IF p_staff_id IS NULL THEN
    RAISE EXCEPTION 'staff_id cannot be null';
  END IF;
  
  IF p_invoice_number IS NULL OR TRIM(p_invoice_number) = '' THEN
    RAISE EXCEPTION 'invoice_number cannot be empty';
  END IF;
  
  IF p_total_amount <= 0 THEN
    RAISE EXCEPTION 'total_amount must be positive';
  END IF;
  
  IF p_end_date < p_start_date THEN
    RAISE EXCEPTION 'end_date must be >= start_date';
  END IF;
  
  -- 1. Create order (this will use RLS policies)
  INSERT INTO orders (
    customer_id,
    branch_id,
    staff_id,
    invoice_number,
    status,
    total_amount,
    subtotal,
    gst_amount,
    start_date,
    end_date,
    start_datetime,
    end_datetime,
    security_deposit_amount,
    security_deposit_collected,
    notes,
    gst_rate
  ) VALUES (
    p_customer_id,
    p_branch_id,
    p_staff_id,
    p_invoice_number,
    p_status,
    p_total_amount,
    p_subtotal,
    p_gst_amount,
    p_start_date::DATE,
    p_end_date::DATE,
    p_start_date,
    p_end_date,
    p_security_deposit_amount,
    p_security_deposit_collected,
    p_notes,
    p_gst_rate
  ) RETURNING id INTO v_order_id;
  
  -- 2. Create order items (this will also use RLS policies)
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    -- Validate item data
    IF (v_item->>'product_name') IS NULL OR TRIM(v_item->>'product_name') = '' THEN
      RAISE EXCEPTION 'Item product_name cannot be empty';
    END IF;
    
    IF (v_item->>'quantity')::INTEGER <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be positive';
    END IF;
    
    IF (v_item->>'price_per_day')::NUMERIC <= 0 THEN
      RAISE EXCEPTION 'Item price_per_day must be positive';
    END IF;
    
    INSERT INTO order_items (
      order_id,
      product_name,
      quantity,
      price_per_day,
      days,
      line_total,
      photo_url
    ) VALUES (
      v_order_id,
      v_item->>'product_name',
      (v_item->>'quantity')::INTEGER,
      (v_item->>'price_per_day')::NUMERIC,
      COALESCE((v_item->>'days')::INTEGER, 1),
      (v_item->>'line_total')::NUMERIC,
      v_item->>'photo_url'
    );
    
    v_items_count := v_items_count + 1;
  END LOOP;
  
  RETURN QUERY SELECT v_order_id, p_invoice_number, v_items_count;
END;
$$ LANGUAGE plpgsql;

COMMIT;
