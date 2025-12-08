-- ============================================
-- FIX: Restart Sequence to Avoid Collisions
-- ============================================

-- If you have existing orders like 'GLANER-1001', the sequence starting at 1001 will error.
-- We safely bump it to 5000 to obscure any previous test data.
ALTER SEQUENCE global_order_seq RESTART WITH 5000;

-- Verification
SELECT nextval('global_order_seq') as new_sequence_start;
