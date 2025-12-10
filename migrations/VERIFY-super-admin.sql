-- Quick check: Does the super admin exist?
SELECT 
  p.id,
  p.username,
  p.full_name,
  p.role,
  p.branch_id,
  p.is_active,
  u.email
FROM profiles p
JOIN auth.users u ON u.id = p.id
WHERE u.email = 'admin@glanzcostumes.in';

-- If this returns 0 rows, the super admin doesn't exist
-- If it returns 1 row, check the role and is_active columns
