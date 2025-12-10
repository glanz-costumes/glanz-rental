-- ============================================
-- CLEANUP: Delete all branches except main branch
-- This will delete IRUPANAM, Panampalli (all 3), and Thripunithura
-- Keeping only "Glanz Costumes" as the main branch
-- ============================================

BEGIN;

-- First, set Glanz Costumes as the main branch (if not already)
UPDATE branches
SET is_main = true
WHERE name = 'Glanz Costumes';

-- Clear is_main from all other branches
UPDATE branches
SET is_main = false
WHERE name != 'Glanz Costumes';

-- Delete all branches except the main one
DELETE FROM branches
WHERE name != 'Glanz Costumes';

COMMIT;

-- ============================================
-- VERIFICATION
-- ============================================

-- Check remaining branches
SELECT 
  id,
  name,
  is_main,
  is_active,
  created_at
FROM branches
ORDER BY name;

-- Expected: Only 1 branch (Glanz Costumes)

-- Count branches
SELECT COUNT(*) as total_branches FROM branches;

-- Expected: 1
