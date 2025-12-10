-- ============================================
-- ADD MAIN BRANCH COLUMN TO BRANCHES TABLE
-- ============================================
-- Run this migration in your Supabase SQL Editor
-- ============================================

-- Step 1: Add is_main column to branches table
ALTER TABLE branches ADD COLUMN IF NOT EXISTS is_main BOOLEAN DEFAULT FALSE;

-- Step 2: Set the first branch as main by default (only if no main branch exists)
UPDATE branches SET is_main = TRUE 
WHERE id = (SELECT id FROM branches ORDER BY created_at ASC LIMIT 1)
AND NOT EXISTS (SELECT 1 FROM branches WHERE is_main = TRUE);

-- Step 3: Create index for quick main branch lookup
CREATE INDEX IF NOT EXISTS idx_branches_is_main ON branches(is_main) WHERE is_main = TRUE;

-- Step 4: Add comment for documentation
COMMENT ON COLUMN branches.is_main IS 'Indicates if this is the main/default branch. Only one branch can be main at a time.';
