-- ============================================
-- FIX: Add Missing RLS Policies for Profiles
-- This allows users to view other staff members
-- Run this AFTER migration 001 or as a standalone fix
-- ============================================

BEGIN;

-- Drop the restrictive policies
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;

-- ============================================
-- SELECT Policies - Who can view profiles
-- ============================================

-- Policy 1: Users can view their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Policy 2: Super admins can view all profiles
CREATE POLICY "Super admins can view all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'super_admin'
    )
  );

-- Policy 3: Branch admins can view profiles from their branch
CREATE POLICY "Branch admins can view branch profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role = 'branch_admin'
      AND (
        p.branch_id = profiles.branch_id
        OR profiles.role = 'super_admin' -- Can see super admins
      )
    )
  );

-- Policy 4: Staff can view profiles from their branch
CREATE POLICY "Staff can view branch profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role = 'staff'
      AND (
        p.branch_id = profiles.branch_id
        OR profiles.role = 'super_admin' -- Can see super admins
      )
    )
  );

-- ============================================
-- UPDATE Policies - Who can update profiles
-- ============================================

-- Policy 1: Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Policy 2: Super admins can update all profiles
CREATE POLICY "Super admins can update all profiles"
  ON profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role = 'super_admin'
    )
  );

-- Policy 3: Branch admins can update profiles from their branch
CREATE POLICY "Branch admins can update branch profiles"
  ON profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role = 'branch_admin'
      AND p.branch_id = profiles.branch_id
      AND profiles.role != 'super_admin' -- Cannot update super admins
    )
  );

COMMIT;

-- ============================================
-- VERIFICATION
-- ============================================

SELECT 
  policyname,
  cmd,
  roles
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd, policyname;

-- Expected: 7 policies total
-- SELECT: 4 policies
-- UPDATE: 3 policies
