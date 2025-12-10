-- ============================================
-- FIX: Enable Branch Creation for Super Admins
-- ============================================
-- This migration fixes the RLS policy for branches to allow INSERT operations
-- The existing policy only has USING clause which doesn't work for INSERT
-- We need to add WITH CHECK clause for INSERT operations
-- ============================================

-- Step 1: Drop the existing policy
DROP POLICY IF EXISTS "Super admins can manage branches" ON branches;

-- Step 2: Recreate the policy with both USING and WITH CHECK clauses
-- USING: For SELECT, UPDATE, DELETE (checking existing rows)
-- WITH CHECK: For INSERT, UPDATE (checking new/modified rows)
CREATE POLICY "Super admins can manage branches"
  ON branches FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'super_admin'
    )
  );

-- Step 3: Verify the policy was created
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'branches'
ORDER BY policyname;

-- Add comment
COMMENT ON POLICY "Super admins can manage branches" ON branches IS 
'Allows super_admin users to create, read, update, and delete branches. Fixed to include WITH CHECK for INSERT operations.';
