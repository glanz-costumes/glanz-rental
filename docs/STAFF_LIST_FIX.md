# Staff List Not Showing - Quick Fix Guide

## Problem
The staff list page is not showing any staff members, even though staff exist in the database.

## Most Likely Cause
**Row Level Security (RLS) policies** on the `profiles` table are blocking the query.

## Solution

### Step 1: Run the RLS Migration in Supabase

1. **Open Supabase Dashboard**
   - Go to your Supabase project
   - Navigate to **SQL Editor**

2. **Run the Migration**
   - Copy the contents of `migrations/fix-staff-rls-simple-direct.sql`
   - Paste it into the SQL Editor
   - Click **Run** or press `Ctrl+Enter`

3. **Verify the Migration**
   - After running, you should see a success message
   - The migration creates a simple policy: "All authenticated users can view all profiles"

### Step 2: Check Browser Console

1. **Open Browser DevTools** (F12)
2. **Go to Console Tab**
3. **Look for these messages:**
   - `Raw staff data from database:` - Shows how many staff were fetched
   - `After filtering: X staff members` - Shows how many are displayed
   - `❌ Error fetching staff:` - Shows any errors

### Step 3: Clear Cache and Refresh

1. **Hard refresh the page**: `Ctrl+Shift+R` (Windows) or `Cmd+Shift+R` (Mac)
2. **Or clear browser cache** and reload

## Expected Behavior After Fix

- **Super Admin**: Should see ALL staff members from all branches
- **Branch Admin**: Should see staff from their branch (filtered by RLS)
- **Staff**: Should see staff from their branch (filtered by RLS)

## If Still Not Working

1. **Check the browser console** for specific error messages
2. **Verify you're logged in** as the correct user role
3. **Check Supabase RLS policies**:
   ```sql
   SELECT policyname, cmd, qual
   FROM pg_policies
   WHERE tablename = 'profiles'
   ORDER BY cmd, policyname;
   ```
   You should see at least:
   - `All authenticated users can view all profiles` (SELECT policy)

4. **Test the query directly** in Supabase SQL Editor:
   ```sql
   SELECT id, username, full_name, role, branch_id, is_active
   FROM profiles
   ORDER BY full_name;
   ```
   This should return all profiles if you're authenticated.

## Migration File Location
`migrations/fix-staff-rls-simple-direct.sql`

