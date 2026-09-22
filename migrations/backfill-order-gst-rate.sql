-- ============================================
-- BACKFILL GST RATE ON EXISTING ORDERS
-- Ensures every historical bill displays the exact GST percentage that was
-- applied at billing time (invoices prefer orders.gst_rate when present).
-- Run this in the Supabase SQL Editor.
-- ============================================

-- 1. Derive gst_rate from the amounts actually billed
UPDATE orders
SET gst_rate = ROUND((gst_amount / subtotal) * 100, 2)
WHERE gst_rate IS NULL
  AND gst_amount IS NOT NULL AND gst_amount > 0
  AND subtotal IS NOT NULL AND subtotal > 0;

-- 2. Ensure the company (super admin) GST settings are enabled at 5%
--    Company-wide GST for all orders is controlled from this profile.
UPDATE profiles
SET gst_enabled = TRUE,
    gst_rate = 5.00
WHERE role = 'super_admin';

-- 3. Verification
-- Recent orders should now carry their GST rate:
SELECT invoice_number, subtotal, gst_amount, gst_rate
FROM orders
ORDER BY created_at DESC
LIMIT 10;
