-- ============================================
-- CREATE SUPER ADMIN USER
-- Creates the initial super admin account for Glanz Costumes
-- Run this ENTIRE script in Supabase SQL Editor
-- ============================================
-- IMPORTANT: This creates a user in auth.users and profiles
-- Email: admin@glanzcostumes.in
-- Password: admin123
-- Role: super_admin
-- ============================================

DO $$
DECLARE
  v_user_id UUID;
  v_user_exists BOOLEAN;
BEGIN
  -- Check if user already exists
  SELECT EXISTS (
    SELECT 1 FROM auth.users WHERE email = 'admin@glanzcostumes.in'
  ) INTO v_user_exists;

  IF v_user_exists THEN
    RAISE NOTICE 'User admin@glanzcostumes.in already exists. Skipping user creation.';
    
    -- Get existing user ID
    SELECT id INTO v_user_id
    FROM auth.users
    WHERE email = 'admin@glanzcostumes.in';
  ELSE
    -- Generate a new UUID for the user
    v_user_id := gen_random_uuid();
    
    -- Insert user into auth.users table
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      'admin@glanzcostumes.in',
      crypt('admin123', gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      NOW(),
      NOW(),
      '',
      '',
      '',
      ''
    );
    
    RAISE NOTICE 'User created with ID: %', v_user_id;
  END IF;

  -- ============================================
  -- Create or update profile for super admin
  -- ============================================

  -- Check if profile exists
  IF EXISTS (SELECT 1 FROM profiles WHERE id = v_user_id) THEN
    -- Update existing profile
    UPDATE profiles SET
      role = 'super_admin',
      is_active = true,
      username = 'admin',
      full_name = 'Super Admin',
      phone = COALESCE(phone, '+91 1234567890'),
      gst_enabled = true,
      gst_rate = 5.00,
      gst_included = false,
      company_name = COALESCE(company_name, 'Glanz Costumes'),
      company_address = COALESCE(company_address, 'Your Address Here'),
      show_qr_code = true,
      show_terms = true,
      updated_at = NOW()
    WHERE id = v_user_id;
    
    RAISE NOTICE 'Profile updated for user: %', v_user_id;
  ELSE
    -- Create new profile
    INSERT INTO profiles (
      id,
      username,
      full_name,
      role,
      branch_id,
      phone,
      is_active,
      gst_enabled,
      gst_rate,
      gst_included,
      company_name,
      company_address,
      show_qr_code,
      show_terms
    ) VALUES (
      v_user_id,
      'admin',
      'Super Admin',
      'super_admin',
      NULL,
      '+91 1234567890',
      true,
      true,
      5.00,
      false,
      'Glanz Costumes',
      'Your Address Here',
      true,
      true
    );
    
    RAISE NOTICE 'Profile created for user: %', v_user_id;
  END IF;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'Super admin setup complete!';
  RAISE NOTICE 'Email: admin@glanzcostumes.in';
  RAISE NOTICE 'Password: admin123';
  RAISE NOTICE 'User ID: %', v_user_id;
  RAISE NOTICE '========================================';
  RAISE NOTICE 'IMPORTANT: Change password after first login!';
END $$;

-- ============================================
-- VERIFICATION
-- ============================================

SELECT 
  u.id,
  u.email,
  u.email_confirmed_at,
  u.created_at,
  p.username,
  p.full_name,
  p.role,
  p.is_active,
  p.company_name
FROM auth.users u
LEFT JOIN profiles p ON u.id = p.id
WHERE u.email = 'admin@glanzcostumes.in';

-- Expected: One row showing the super admin user

-- ============================================
-- IMPORTANT NOTES
-- ============================================
-- 1. The password is 'admin123' - CHANGE THIS AFTER FIRST LOGIN!
-- 2. The super admin can access all branches
-- 3. Update company_address in the profiles table with actual address
-- 4. Update phone number if needed
-- 5. You can login immediately with:
--    Email: admin@glanzcostumes.in
--    Password: admin123
