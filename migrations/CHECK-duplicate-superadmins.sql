-- Check for duplicate super admins
SELECT 
  p.id,
  u.email,
  p.username,
  p.full_name,
  p.role,
  p.created_at
FROM profiles p
JOIN auth.users u ON u.id = p.id
WHERE p.role = 'super_admin'
ORDER BY p.created_at;

-- If you see multiple rows, we need to keep only the latest one
-- and delete the duplicates
