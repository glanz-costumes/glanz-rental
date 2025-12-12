-- ============================================
-- SIMPLE DIRECT FIX: Staff (Profiles) RLS Policies
-- This ensures super admin can see ALL staff members
-- Run this in Supabase SQL Editor
-- ============================================

BEGIN;

-- ============================================
-- STEP 1: Drop ALL existing policies on profiles
-- ============================================

DO $$ 
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT policyname 
        FROM pg_policies 
        WHERE tablename = 'profiles'
    ) LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON profiles', r.policyname);
    END LOOP;
END $$;

-- ============================================
-- STEP 2: Create SIMPLE SELECT Policy
-- ============================================
-- Single policy that allows ALL authenticated users to view ALL profiles
-- This is the simplest and most reliable approach

CREATE POLICY "All authenticated users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- STEP 3: Create INSERT Policies
-- ============================================

-- Super admins can create profiles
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

-- Branch admins can create profiles for their branch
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
-- STEP 4: Create UPDATE Policies
-- ============================================

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Super admins can update any profile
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

-- Branch admins can update profiles in their branch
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

-- Check that policies are created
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

-- Expected: 
-- SELECT: 1 policy (all authenticated users)
-- INSERT: 2 policies (super admin + branch admin)
-- UPDATE: 3 policies (own + super admin + branch admin)

-- Test: This should return ALL profiles when run as authenticated user
SELECT id, username, full_name, role, branch_id, is_active
FROM profiles
ORDER BY full_name;

