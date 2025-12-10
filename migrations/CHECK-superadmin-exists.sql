-- Check if super admin exists and get all details
SELECT 
  p.id,
  u.email,
  p.username,
  p.full_name,
  p.phone,
  p.role,
  p.branch_id,
  p.is_active,
  p.created_at
FROM profiles p
JOIN auth.users u ON u.id = p.id
WHERE u.email = 'admin@glanzcostumes.in'
   OR p.role = 'super_admin';

-- If this returns 0 rows, super admin doesn't exist
-- If it returns rows, check the role column
