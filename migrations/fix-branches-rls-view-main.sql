-- ============================================
-- FIX: Allow All Users to View Main Branch
-- ============================================
-- This fixes the RLS policy so users can view the main branch
-- even when doing join queries (profiles.branch:branches(*))
-- This ensures branch names display correctly in the dashboard
-- ============================================

-- Step 1: Drop the existing restrictive policy
DROP POLICY IF EXISTS "Branch admins and staff can view own branch" ON branches;
DROP POLICY IF EXISTS "Users can view own branch and main branch" ON branches;
DROP POLICY IF EXISTS "Users can view branches" ON branches;

-- Step 2: Create a new policy that allows:
-- 1. Users to view their own branch (if branch_id is set)
-- 2. ALL authenticated users to view the main branch (for dashboard display)
-- 3. Super admins to view all branches
CREATE POLICY "Users can view own branch and main branch"
  ON branches FOR SELECT
  USING (
    -- Super admin can view all branches
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
    OR
    -- Allow viewing own branch
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.branch_id = branches.id
    )
    OR
    -- Allow ALL authenticated users to view main branch (for dashboard/join queries)
    branches.is_main = TRUE
  );

-- Step 3: Verify the policy was created
SELECT 
  schemaname,
  tablename,
  policyname,
  cmd,
  qual
FROM pg_policies
WHERE tablename = 'branches'
ORDER BY policyname;

-- Add comment
COMMENT ON POLICY "Users can view own branch and main branch" ON branches IS 
'Allows users to view their own branch and the main branch. Super admins can view all branches. This ensures the main branch is visible in join queries for dashboard display.';
