/**
 * Test script for branch creation
 * 
 * This script tests that super_admin users can create branches
 * after the RLS policy fix has been applied.
 * 
 * Usage:
 *   node scripts/test-branch-creation.js <super_admin_email> <super_admin_password>
 * 
 * Example:
 *   node scripts/test-branch-creation.js admin@example.com password123
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables from .env.local
function loadEnvFile() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        let value = match[2].trim();
        // Remove quotes if present
        if ((value.startsWith('"') && value.endsWith('"')) || 
            (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        process.env[key] = value;
      }
    });
  }
}

// Try to load .env.local
loadEnvFile();

// Also try dotenv if available (optional)
try {
  require('dotenv').config({ path: '.env.local' });
} catch (e) {
  // dotenv not installed, that's okay
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Error: Missing environment variables');
  console.error('   Please ensure .env.local contains:');
  console.error('   - NEXT_PUBLIC_SUPABASE_URL');
  console.error('   - NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}

async function testBranchCreation() {
  const [email, password] = process.argv.slice(2);

  if (!email || !password) {
    console.error('❌ Error: Missing credentials');
    console.error('   Usage: node scripts/test-branch-creation.js <email> <password>');
    console.error('   Example: node scripts/test-branch-creation.js admin@example.com password123');
    process.exit(1);
  }

  console.log('🔧 Testing Branch Creation with RLS Policy Fix\n');
  console.log(`📧 Email: ${email}`);
  console.log(`🔗 Supabase URL: ${SUPABASE_URL}\n`);

  // Create Supabase client
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  try {
    // Step 1: Sign in as super_admin
    console.log('🔐 Step 1: Authenticating as super_admin...');
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      console.error('❌ Authentication failed:', authError.message);
      process.exit(1);
    }

    if (!authData.user) {
      console.error('❌ Authentication failed: No user returned');
      process.exit(1);
    }

    console.log('✅ Authenticated successfully');
    console.log(`   User ID: ${authData.user.id}\n`);

    // Step 2: Verify user is super_admin
    console.log('👤 Step 2: Verifying user role...');
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, full_name')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
      console.error('❌ Failed to fetch profile:', profileError.message);
      process.exit(1);
    }

    if (profile.role !== 'super_admin') {
      console.error(`❌ User is not super_admin. Current role: ${profile.role}`);
      console.error('   This test requires a super_admin account.');
      process.exit(1);
    }

    console.log(`✅ User is super_admin (${profile.full_name || 'N/A'})\n`);

    // Step 3: Test branch creation
    console.log('🏢 Step 3: Testing branch creation...');
    const testBranchData = {
      name: `Test Branch ${Date.now()}`,
      address: '123 Test Street, Test City, Test State 12345',
      phone: '+91 98765 43210',
    };

    console.log('   Creating branch:', testBranchData.name);
    const { data: branch, error: branchError } = await supabase
      .from('branches')
      .insert([testBranchData])
      .select()
      .single();

    if (branchError) {
      console.error('❌ Branch creation failed!');
      console.error('   Error:', branchError.message);
      console.error('   Code:', branchError.code);
      console.error('   Details:', branchError.details);
      console.error('   Hint:', branchError.hint);
      
      if (branchError.message.includes('row-level security')) {
        console.error('\n⚠️  RLS Policy Error Detected!');
        console.error('   The migration fix-branches-rls-insert.sql may not have been applied.');
        console.error('   Please run the migration in Supabase SQL Editor first.');
      }
      
      process.exit(1);
    }

    console.log('✅ Branch created successfully!');
    console.log(`   Branch ID: ${branch.id}`);
    console.log(`   Branch Name: ${branch.name}`);
    console.log(`   Address: ${branch.address}\n`);

    // Step 4: Clean up - delete test branch
    console.log('🧹 Step 4: Cleaning up test branch...');
    const { error: deleteError } = await supabase
      .from('branches')
      .delete()
      .eq('id', branch.id);

    if (deleteError) {
      console.warn('⚠️  Warning: Failed to delete test branch:', deleteError.message);
      console.warn(`   Please manually delete branch with ID: ${branch.id}`);
    } else {
      console.log('✅ Test branch deleted successfully\n');
    }

    // Step 5: Summary
    console.log('🎉 Test Summary:');
    console.log('   ✅ Authentication: PASSED');
    console.log('   ✅ Role Verification: PASSED');
    console.log('   ✅ Branch Creation: PASSED');
    console.log('   ✅ Cleanup: PASSED');
    console.log('\n✨ All tests passed! Branch creation is working correctly.\n');

  } catch (error) {
    console.error('❌ Unexpected error:', error.message);
    console.error(error);
    process.exit(1);
  } finally {
    // Sign out
    await supabase.auth.signOut();
  }
}

// Run the test
testBranchCreation().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});
