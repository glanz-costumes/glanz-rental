-- ============================================
-- ADD PANAMPALLI BRANCH AS MAIN BRANCH
-- ============================================
-- This script adds a new branch "Panampalli" and sets it as the main branch
-- ============================================

-- Step 1: Unset any existing main branch
UPDATE branches 
SET is_main = FALSE 
WHERE is_main = TRUE;

-- Step 2: Insert the new Panampalli branch and set it as main
INSERT INTO branches (name, address, phone, is_main, is_active)
VALUES (
  'Panampalli',
  '2nd Floor South Star Estate Panampalli Nagar',
  '8590377418',
  TRUE,
  TRUE
)
RETURNING id, name, address, phone, is_main, is_active, created_at;

-- Step 3: Verify
SELECT 
  id,
  name,
  address,
  phone,
  is_main,
  is_active,
  created_at
FROM branches
WHERE name = 'Panampalli';
