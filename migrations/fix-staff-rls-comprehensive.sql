-- ============================================
-- COMPREHENSIVE FIX: Staff (Profiles) RLS Policies
-- This fixes both viewing and creating staff for super admin
-- Run this in Supabase SQL Editor
-- ============================================

BEGIN;

-- ============================================
-- STEP 1: Drop ALL existing policies on profiles
-- ============================================

DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Staff can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Authenticated users can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can update branch profiles" ON profiles;
DROP POLICY IF EXISTS "Super admins can create profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can create branch profiles" ON profiles;

-- ============================================
-- STEP 2: SELECT Policies - Who can view profiles
-- ============================================

-- Policy 1: Users can always view their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Policy 2: All authenticated users can view all profiles
-- This is the simplest approach - application layer handles filtering
CREATE POLICY "Authenticated users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- STEP 3: INSERT Policies - Who can create profiles (staff)
-- ============================================

-- Policy 1: Super admins can create profiles (staff)
CREATE POLICY "Super admins can create profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
    )
  );

-- Policy 2: Branch admins can create profiles for their branch
CREATE POLICY "Branch admins can create branch profiles"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'branch_admin'
      AND p.branch_id = profiles.branch_id
    )
  );

-- ============================================
-- STEP 4: UPDATE Policies - Who can update profiles
-- ============================================

-- Policy 1: Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policy 2: Super admins can update any profile
CREATE POLICY "Super admins can update all profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'super_admin'
    )
  );

-- Policy 3: Branch admins can update profiles in their branch
CREATE POLICY "Branch admins can update branch profiles"
  ON profiles FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'branch_admin'
      AND p.branch_id = profiles.branch_id
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles AS p
      WHERE p.id = auth.uid()
      AND p.role = 'branch_admin'
      AND p.branch_id = profiles.branch_id
    )
  );

COMMIT;

-- ============================================
-- VERIFICATION
-- ============================================

-- Check that all policies are created
SELECT 
  policyname,
  cmd,
  permissive,
  roles,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY cmd, policyname;

-- Expected policies:
-- SELECT: 2 policies (own profile + all profiles)
-- INSERT: 2 policies (super admin + branch admin)
-- UPDATE: 3 policies (own profile + super admin + branch admin)

-- Test query (should return all profiles if you're authenticated)
SELECT id, username, full_name, role, branch_id, is_active
FROM profiles
ORDER BY full_name
LIMIT 10;

