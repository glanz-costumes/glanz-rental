-- ============================================
-- CREATE SUPER ADMIN - SIMPLE VERSION
-- Email: admin@glanzcostumes.in
-- Password: admin123
-- ============================================

DO $$
DECLARE
  v_user_id UUID;
BEGIN
  -- Generate UUID
  v_user_id := gen_random_uuid();
  
  -- Create auth user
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
  
  -- Create profile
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
  
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Super Admin Created Successfully!';
  RAISE NOTICE 'Email: admin@glanzcostumes.in';
  RAISE NOTICE 'Password: admin123';
  RAISE NOTICE 'User ID: %', v_user_id;
  RAISE NOTICE '========================================';
END $$;

-- Verify
SELECT 
  p.id,
  u.email,
  p.username,
  p.full_name,
  p.role,
  p.phone,
  p.is_active
FROM profiles p
JOIN auth.users u ON u.id = p.id
WHERE u.email = 'admin@glanzcostumes.in';

-- Expected: 1 row with super_admin role
