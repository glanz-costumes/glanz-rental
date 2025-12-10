-- ============================================
-- FIX: Simplified RLS Policies for Profiles (No Recursion)
-- This fixes the 500 error caused by recursive policies
-- Run this to replace the broken policies
-- ============================================

BEGIN;

-- Drop all existing policies on profiles
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Staff can view branch profiles" ON profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
DROP POLICY IF EXISTS "Super admins can update all profiles" ON profiles;
DROP POLICY IF EXISTS "Branch admins can update branch profiles" ON profiles;

-- ============================================
-- SIMPLE SELECT POLICY - Allow all authenticated users to view profiles
-- ============================================
-- This is the simplest approach that works
-- We'll handle filtering in the application layer if needed

CREATE POLICY "Authenticated users can view all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

-- ============================================
-- UPDATE POLICIES - Who can update profiles
-- ============================================

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

COMMIT;

-- ============================================
-- VERIFICATION
-- ============================================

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
-- SELECT: 1 policy (allow all)
-- UPDATE: 1 policy (own profile only)

-- Test the query that was failing
SELECT id, username, full_name, role, branch_id
FROM profiles
ORDER BY full_name
LIMIT 5;
