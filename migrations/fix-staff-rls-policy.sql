-- ============================================
-- FIX: Ensure Staff (Profiles) RLS Policy Allows Viewing All Staff
-- This ensures the staff list page can display staff members
-- Run this in Supabase SQL Editor if staff data is not showing
-- 
-- NOTE: This is a simplified version. For comprehensive fix including INSERT/UPDATE,
-- use migrations/fix-staff-rls-comprehensive.sql instead
-- ============================================

BEGIN;

-- Drop existing restrictive policies that might block staff viewing
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Staff can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Authenticated users can view all profiles" ON profiles;

-- ============================================
-- SIMPLE SELECT POLICY - Allow all authenticated users to view profiles
-- ============================================
-- This is the simplest approach that works
-- Application layer handles branch filtering if needed

-- Policy 1: Users can always view their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Policy 2: All authenticated users can view all profiles
CREATE POLICY "Authenticated users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- UPDATE POLICIES - Who can update profiles
-- ============================================

-- Users can update their own profile
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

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

-- Expected: 2 policies
-- SELECT: 1 policy (allow all authenticated users)
-- UPDATE: 1 policy (own profile only)

-- Test query (should return all profiles if you're authenticated)
SELECT id, username, full_name, role, branch_id
FROM profiles
ORDER BY full_name
LIMIT 10;

