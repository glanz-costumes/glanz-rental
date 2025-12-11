-- ============================================
-- UPDATE CUSTOMER RLS POLICIES
-- Change from branch-isolated to shared across all branches
-- ============================================
-- 
-- Date: 2024-12-19
-- Purpose: Make customers accessible to all authenticated users across all branches
-- 
-- Business Requirement: Customers are shared across all branches (not branch-isolated)
-- 
-- Note: The branch_id field remains in the customers table for data organization
-- but does not restrict access. All authenticated users can view, create, and update
-- customers regardless of branch assignment.
--

-- Drop existing branch-isolated policies
DROP POLICY IF EXISTS "Users can view customers from own branch" ON customers;
DROP POLICY IF EXISTS "Users can create customers in own branch" ON customers;
DROP POLICY IF EXISTS "Users can update customers in own branch" ON customers;

-- Drop any existing shared policies (in case migration was run before)
DROP POLICY IF EXISTS "All authenticated users can view all customers" ON customers;
DROP POLICY IF EXISTS "All authenticated users can create customers" ON customers;
DROP POLICY IF EXISTS "All authenticated users can update customers" ON customers;

-- Create shared policies (all authenticated users can access all customers)
CREATE POLICY "All authenticated users can view all customers"
  ON customers FOR SELECT
  USING (auth.role() = 'authenticated');

CREATE POLICY "All authenticated users can create customers"
  ON customers FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "All authenticated users can update customers"
  ON customers FOR UPDATE
  USING (auth.role() = 'authenticated');

-- Add comments for documentation
COMMENT ON POLICY "All authenticated users can view all customers" ON customers IS 
  'All authenticated users can view all customers across all branches. Customers are shared resources.';

COMMENT ON POLICY "All authenticated users can create customers" ON customers IS 
  'All authenticated users can create customers. The branch_id field is optional and used for data organization only.';

COMMENT ON POLICY "All authenticated users can update customers" ON customers IS 
  'All authenticated users can update any customer across all branches.';

-- Note: DELETE policy is not included as customer deletion should be handled
-- through soft delete (is_active flag) or through a separate API route with
-- additional business logic checks (e.g., checking for existing orders).

