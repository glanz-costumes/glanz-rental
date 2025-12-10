# Phase 1 Deployment Guide

## 🎯 Overview
This guide walks you through deploying Phase 1: Critical Security Fixes to your Glanz Rental system.

**What's Included:**
- ✅ Database audit script
- ✅ Consolidated RLS policies
- ✅ Database constraints
- ✅ Transaction-based order creation
- ✅ Updated TypeScript code

---

## ⚠️ PREREQUISITES (CRITICAL - DO FIRST)

### 1. Backup Your Database
```sql
-- In Supabase Dashboard:
-- 1. Go to Database → Backups
-- 2. Click "Create Backup"
-- 3. Wait for completion
-- 4. Download backup file
```

### 2. Test Environment Setup
- Create a staging/test Supabase project
- Copy production data to staging
- Test all migrations in staging FIRST

---

## 📋 DEPLOYMENT STEPS

### Step 1: Audit Current State (15 minutes)

1. **Open Supabase SQL Editor**
   - Go to your Supabase project
   - Navigate to SQL Editor

2. **Run Audit Script**
   - Open: `migrations/audit-current-database-state.sql`
   - Copy entire contents
   - Paste into SQL Editor
   - Click "Run"

3. **Save Results**
   - Copy all query results
   - Save to a file: `audit-results-before-fix.txt`
   - Review for any critical issues

**Expected Output:**
- List of current RLS policies
- Count of data integrity issues
- Current constraints
- Database statistics

**⚠️ STOP if you see:**
- Large number of invalid dates (>10)
- Many negative amounts
- Orphaned records

→ Fix data issues before proceeding

---

### Step 2: Deploy RLS Policies (20 minutes)

1. **Review Migration**
   - Open: `migrations/001-consolidated-rls-policies-final.sql`
   - Read through to understand changes

2. **Test in Staging First**
   - Run in staging environment
   - Verify no errors
   - Test with different user roles:
     - Super admin
     - Branch admin
     - Staff

3. **Deploy to Production**
   ```sql
   -- In Supabase SQL Editor (Production)
   -- Copy and paste entire contents of:
   -- migrations/001-consolidated-rls-policies-final.sql
   
   -- Click "Run"
   ```

4. **Verify Deployment**
   ```sql
   -- Run verification query at end of migration file
   SELECT 
     tablename,
     policyname,
     cmd
   FROM pg_policies
   WHERE tablename IN ('orders', 'order_items', 'customers', 'branches', 'profiles')
   ORDER BY tablename, cmd, policyname;
   ```

**Expected Result:**
- 13 total policies created
- No errors
- All tables have policies

**✅ Success Criteria:**
- [ ] All old policies dropped
- [ ] 13 new policies created
- [ ] Verification query shows all policies
- [ ] No errors in execution

---

### Step 3: Add Database Constraints (15 minutes)

1. **Check for Invalid Data**
   - Review audit results from Step 1
   - If invalid data exists, fix it first:
   
   ```sql
   -- Example: Fix invalid date ranges
   UPDATE orders 
   SET end_date = start_date + INTERVAL '1 day'
   WHERE end_date < start_date;
   
   -- Example: Fix negative amounts
   UPDATE orders 
   SET total_amount = ABS(total_amount)
   WHERE total_amount <= 0;
   ```

2. **Deploy Constraints**
   ```sql
   -- In Supabase SQL Editor
   -- Copy and paste entire contents of:
   -- migrations/002-add-database-constraints.sql
   
   -- Click "Run"
   ```

3. **Verify Constraints**
   ```sql
   -- Run verification query at end of migration
   SELECT 
     conrelid::regclass as table_name,
     conname as constraint_name,
     pg_get_constraintdef(oid) as definition
   FROM pg_constraint 
   WHERE conrelid IN ('orders'::regclass, 'order_items'::regclass)
     AND contype = 'c'
   ORDER BY conrelid::regclass, conname;
   ```

**Expected Result:**
- 16 constraints added (8 for orders, 8 for order_items)
- All constraints active

**✅ Success Criteria:**
- [ ] All constraints created successfully
- [ ] No warnings about invalid data
- [ ] Verification query shows all constraints

---

### Step 4: Deploy Transaction Function (10 minutes)

1. **Deploy Function**
   ```sql
   -- In Supabase SQL Editor
   -- Copy and paste entire contents of:
   -- migrations/003-create-order-transaction-function.sql
   
   -- Click "Run"
   ```

2. **Verify Function**
   ```sql
   -- Run verification query at end of migration
   SELECT 
     routine_name,
     routine_type,
     data_type
   FROM information_schema.routines
   WHERE routine_name = 'create_order_with_items'
     AND routine_schema = 'public';
   ```

**Expected Result:**
- Function `create_order_with_items` created
- Type: FUNCTION
- Returns: TABLE

**✅ Success Criteria:**
- [ ] Function created successfully
- [ ] Verification query shows function exists
- [ ] No errors

---

### Step 5: Deploy Code Changes (10 minutes)

1. **Commit Changes**
   ```bash
   cd "c:\Supportta Projects\ROR\glanz-rental"
   git add lib/queries/orders.ts
   git commit -m "Phase 1: Use transaction function for order creation"
   ```

2. **Deploy to Vercel/Production**
   ```bash
   git push origin main
   ```
   
   Or if using Vercel:
   - Push will auto-deploy
   - Monitor deployment in Vercel dashboard

3. **Wait for Deployment**
   - Check Vercel dashboard
   - Wait for "Ready" status

**✅ Success Criteria:**
- [ ] Code committed to git
- [ ] Deployment successful
- [ ] No build errors

---

### Step 6: Test Everything (20 minutes)

#### Test 1: Order Creation (Super Admin)
1. Login as super admin
2. Go to "New Order"
3. Select a branch (should see branch selector)
4. Fill in all fields
5. Add items with photos
6. Create order
7. **Expected:** Order created successfully

#### Test 2: Order Creation (Branch Admin)
1. Login as branch admin
2. Go to "New Order"
3. Fill in all fields
4. Add items
5. Create order
6. **Expected:** Order created successfully

#### Test 3: Order Creation (Staff)
1. Login as staff
2. Go to "New Order"
3. Fill in all fields
4. Add items
5. Create order
6. **Expected:** Order created successfully

#### Test 4: Transaction Rollback
1. Try to create order with invalid data:
   - End date before start date
   - Negative amount
   - Empty product name
2. **Expected:** Order creation fails, no partial order created

#### Test 5: RLS Policies
1. Login as staff from Branch A
2. Try to view customers from Branch B
3. **Expected:** Cannot see other branch's customers

#### Test 6: Database Constraints
Try these in SQL Editor:
```sql
-- Should FAIL: Invalid date range
INSERT INTO orders (customer_id, branch_id, staff_id, invoice_number, status, total_amount, subtotal, start_date, end_date, start_datetime, end_datetime)
VALUES ('valid-customer-id', 'valid-branch-id', 'valid-staff-id', 'TEST-001', 'active', 1000, 1000, '2025-12-31', '2025-12-01', NOW(), NOW());

-- Should FAIL: Negative amount
INSERT INTO orders (customer_id, branch_id, staff_id, invoice_number, status, total_amount, subtotal, start_date, end_date, start_datetime, end_datetime)
VALUES ('valid-customer-id', 'valid-branch-id', 'valid-staff-id', 'TEST-002', 'active', -1000, 1000, NOW(), NOW() + INTERVAL '1 day', NOW(), NOW() + INTERVAL '1 day');
```

**Expected:** Both inserts should fail with constraint violations

**✅ Success Criteria:**
- [ ] All user roles can create orders
- [ ] Invalid orders are rejected
- [ ] No partial orders created on failure
- [ ] Branch isolation works
- [ ] Database constraints prevent invalid data

---

## 🔄 ROLLBACK PROCEDURE

If something goes wrong:

### Rollback Step 1: Restore Database
```sql
-- In Supabase Dashboard:
-- 1. Go to Database → Backups
-- 2. Select backup from before deployment
-- 3. Click "Restore"
-- 4. Wait for completion
```

### Rollback Step 2: Revert Code
```bash
cd "c:\Supportta Projects\ROR\glanz-rental"
git revert HEAD
git push origin main
```

### Rollback Step 3: Verify
- Test order creation
- Check that old functionality works
- Monitor error logs

---

## 📊 POST-DEPLOYMENT MONITORING

### Monitor for 24 Hours

1. **Check Error Logs**
   - Supabase Dashboard → Logs
   - Look for RLS policy errors
   - Look for constraint violations

2. **Monitor Order Creation**
   - Track success rate
   - Check for partial orders
   - Verify transaction rollback works

3. **Check Performance**
   - Order creation time
   - Page load times
   - Database query times

### Key Metrics

| Metric | Target | How to Check |
|--------|--------|--------------|
| Order creation success rate | >99% | Count successful vs failed orders |
| RLS policy errors | 0 | Check Supabase logs |
| Constraint violations | 0 (except intentional) | Check Supabase logs |
| Partial orders | 0 | Query for orders without items |
| Average order creation time | <2s | Monitor in application |

---

## ❓ TROUBLESHOOTING

### Issue: "RLS policy error when creating order"
**Solution:**
1. Check user's role and branch_id in profiles table
2. Verify RLS policies are active
3. Check if user has permission for selected branch

### Issue: "Constraint violation on order creation"
**Solution:**
1. Check validation in frontend
2. Verify data being sent to database
3. Check which constraint is failing
4. Fix data or adjust constraint

### Issue: "Function create_order_with_items does not exist"
**Solution:**
1. Verify migration 003 was run successfully
2. Check function exists in database
3. Re-run migration if needed

### Issue: "Partial order created (order exists but no items)"
**Solution:**
1. This should NOT happen with new transaction function
2. If it does, check if function is being used
3. Verify RPC call in code
4. Check database logs for errors

---

## ✅ COMPLETION CHECKLIST

### Pre-Deployment
- [ ] Database backed up
- [ ] Staging environment tested
- [ ] Audit script run and results saved
- [ ] Invalid data cleaned up

### Deployment
- [ ] Migration 001 (RLS policies) deployed
- [ ] Migration 002 (Constraints) deployed
- [ ] Migration 003 (Transaction function) deployed
- [ ] Code changes deployed
- [ ] All deployments verified

### Testing
- [ ] Super admin can create orders
- [ ] Branch admin can create orders
- [ ] Staff can create orders
- [ ] Invalid orders are rejected
- [ ] Transaction rollback works
- [ ] Branch isolation works
- [ ] Database constraints work

### Monitoring
- [ ] Error logs checked (no RLS errors)
- [ ] Order creation success rate >99%
- [ ] No partial orders found
- [ ] Performance acceptable

---

## 📞 SUPPORT

If you encounter issues:
1. Check troubleshooting section above
2. Review Supabase logs for specific errors
3. Check git history for recent changes
4. Use rollback procedure if needed

---

**Phase 1 Complete! 🎉**

Next: Proceed to Phase 2 - Order Creation Fixes
