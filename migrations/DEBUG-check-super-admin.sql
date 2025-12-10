-- ============================================
-- DEBUG: Check if Super Admin Exists
-- Run this to verify the super admin was created
-- ============================================

-- Check auth.users table
SELECT 
  'AUTH USER' as table_name,
  id,
  email,
  email_confirmed_at,
  created_at
FROM auth.users
WHERE email = 'admin@glanzcostumes.in';

-- Check profiles table
SELECT 
  'PROFILE' as table_name,
  id,
  username,
  full_name,
  role,
  branch_id,
  is_active,
  created_at
FROM profiles
WHERE id IN (SELECT id FROM auth.users WHERE email = 'admin@glanzcostumes.in');

-- Check if RLS is blocking the query
-- This query bypasses RLS (run as service role)
SELECT 
  'ALL PROFILES (BYPASSING RLS)' as info,
  id,
  username,
  full_name,
  role,
  branch_id,
  phone
FROM profiles
ORDER BY created_at DESC
LIMIT 10;

-- Check RLS policies on profiles table
SELECT 
  'RLS POLICIES' as info,
  policyname,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles';
