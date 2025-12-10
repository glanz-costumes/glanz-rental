-- Check branches table RLS policies and data
SELECT 
  'BRANCHES DATA' as info,
  id,
  name,
  is_main,
  is_active,
  created_at
FROM branches
ORDER BY is_main DESC, name;

-- Check RLS policies on branches
SELECT 
  'BRANCHES RLS POLICIES' as info,
  policyname,
  cmd,
  permissive,
  roles,
  qual
FROM pg_policies
WHERE tablename = 'branches'
ORDER BY cmd, policyname;

-- Check if there are any orders linked to branches
SELECT 
  'ORDERS PER BRANCH' as info,
  b.name as branch_name,
  COUNT(o.id) as order_count
FROM branches b
LEFT JOIN orders o ON o.branch_id = b.id
GROUP BY b.id, b.name
ORDER BY b.name;
