# 🔐 Super Admin Setup Guide

## Quick Setup

### Step 1: Run the Migration

Open Supabase SQL Editor and run:

```sql
-- Copy entire contents of:
migrations/005-create-super-admin-user.sql

-- Paste and Run
```

### Step 2: Verify Creation

After running the migration, you should see:
```
Super admin user created successfully!
Email: admin@glanzcostumes.in
Password: admin123
User ID: [some-uuid]
```

### Step 3: Login

1. Go to your application login page
2. Enter credentials:
   - **Email:** `admin@glanzcostumes.in`
   - **Password:** `admin123`
3. Click Login

---

## ⚠️ IMPORTANT: Change Password After First Login!

For security, change the password immediately after first login:

1. Login with `admin123`
2. Go to Profile/Settings
3. Change password to something secure

---

## 📝 What Was Created

### Auth User
- **Email:** admin@glanzcostumes.in
- **Password:** admin123 (hashed with bcrypt)
- **Email Confirmed:** Yes (auto-confirmed)
- **Status:** Active

### Profile
- **Username:** admin
- **Full Name:** Super Admin
- **Role:** super_admin
- **Branch:** None (can access all branches)
- **Phone:** +91 1234567890 (update this)
- **GST Enabled:** Yes (5% rate)
- **Company Name:** Glanz Costumes

---

## 🔧 Customization

### Update Company Details

After login, update these in your profile:

```sql
-- Update company address
UPDATE profiles 
SET company_address = 'Your actual address here'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@glanzcostumes.in');

-- Update phone number
UPDATE profiles 
SET phone = '+91 YOUR_PHONE_NUMBER'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@glanzcostumes.in');

-- Update company name if needed
UPDATE profiles 
SET company_name = 'Your Company Name'
WHERE id = (SELECT id FROM auth.users WHERE email = 'admin@glanzcostumes.in');
```

---

## ✅ Super Admin Capabilities

As super admin, you can:
- ✅ Access all branches
- ✅ Create and manage branches
- ✅ Create and manage staff
- ✅ View all orders across all branches
- ✅ Create orders in any branch
- ✅ Manage all customers
- ✅ View all reports
- ✅ Configure system settings

---

## 🆘 Troubleshooting

### Can't Login?

1. **Check email is correct:** `admin@glanzcostumes.in`
2. **Check password is correct:** `admin123`
3. **Verify user exists:**
   ```sql
   SELECT email, email_confirmed_at 
   FROM auth.users 
   WHERE email = 'admin@glanzcostumes.in';
   ```

### User Not Found?

Re-run the migration:
```sql
-- migrations/005-create-super-admin-user.sql
```

### Need to Reset Password?

```sql
-- Update password in database
UPDATE auth.users
SET encrypted_password = crypt('NEW_PASSWORD', gen_salt('bf'))
WHERE email = 'admin@glanzcostumes.in';
```

---

## 📋 Next Steps

1. ✅ Run migration to create super admin
2. ✅ Login with credentials
3. ⚠️ Change password immediately
4. 📝 Update company details
5. 📝 Update phone number
6. 🏢 Create your first branch (if not exists)
7. 👥 Add staff members

---

**Super Admin Created! 🎉**

**Login Credentials:**
- Email: `admin@glanzcostumes.in`
- Password: `admin123`

**Remember to change the password after first login!**
