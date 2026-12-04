/**
 * scripts/test_local_ai_coach.ts
 *
 * Local End-to-End Integration Test for REAL LEVELING AI Coach
 *
 * Requirements:
 * - Uses local Supabase auth flow to get a genuine local session.
 * - Calls local Edge Function at http://127.0.0.1:54321/functions/v1/ai-coach.
 * - NEVER prints or logs JWT access token or Gemini API key.
 */

import { createClient } from '@supabase/supabase-js';

const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';
const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

const TEST_EMAIL = 'hunter_local_test@realleveling.test';
const TEST_PASSWORD = 'HunterLevel99!TestPass';

async function runLocalIntegrationTest() {
  console.log('⚔️ Starting REAL LEVELING Local AI Coach Integration Test...\n');

  const supabase = createClient(LOCAL_SUPABASE_URL, LOCAL_ANON_KEY);

  // 1. Authenticate with local Supabase Auth
  console.log('▶ Step 1: Authenticating with local Supabase Auth...');
  let sessionToken: string | null = null;
  let userId: string | null = null;

  // Try signing in first
  const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
    email: TEST_EMAIL,
    password: TEST_PASSWORD,
  });

  if (signInData?.session?.access_token) {
    sessionToken = signInData.session.access_token;
    userId = signInData.user.id;
    console.log('  ✓ Signed in as existing local test hunter [User ID: ' + userId.substring(0, 8) + '...]');
  } else {
    // Try signing up
    console.log('  Creating new local test hunter account...');
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    if (signUpError) {
      console.error('❌ Failed to sign up test user:', signUpError.message);
      process.exit(1);
    }

    if (signUpData?.session?.access_token) {
      sessionToken = signUpData.session.access_token;
      userId = signUpData.user?.id || null;
      console.log('  ✓ Created and signed in as local test hunter [User ID: ' + userId?.substring(0, 8) + '...]');
    } else if (signUpData?.user?.id) {
      userId = signUpData.user.id;
      // In local dev, if email confirmation is required, confirm it in postgres
      console.log('  Account created; confirming email locally in database...');
      const { execSync } = require('child_process');
      execSync(
        `docker exec supabase_db_REAL_LEVLING psql -U postgres -d postgres -c "UPDATE auth.users SET email_confirmed_at = now() WHERE id = '${userId}';"`
      );

      // Now sign in
      const { data: reSignIn, error: reSignError } = await supabase.auth.signInWithPassword({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
      });

      if (reSignError || !reSignIn.session) {
        console.error('❌ Re-signin failed:', reSignError?.message);
        process.exit(1);
      }

      sessionToken = reSignIn.session.access_token;
      console.log('  ✓ Local test hunter verified and signed in.');
    }
  }

  if (!sessionToken || !userId) {
    console.error('❌ Unable to obtain valid local session token.');
    process.exit(1);
  }

  // 2. Ensure test user has a minimal profile and progression record
  console.log('\n▶ Step 2: Verifying hunter dossier in local database...');
  const { data: profile } = await supabase.from('profiles').select('id, username').eq('id', userId).maybeSingle();
  if (!profile) {
    console.log('  Initializing local hunter profile...');
    await supabase.from('profiles').upsert({
      id: userId,
      username: 'HunterSung',
      fitness_goal: 'general_fitness',
      fitness_experience: 'intermediate',
      selected_goals: ['Strength', 'Discipline'],
    });
  }

  const { data: progression } = await supabase.from('user_progression').select('id, current_level').eq('id', userId).maybeSingle();
  if (!progression) {
    console.log('  Initializing local hunter progression...');
    await supabase.from('user_progression').upsert({
      id: userId,
      current_level: 25,
      total_xp: 4500,
      coins: 1200,
      gems: 45,
    });
  }

  const { data: stats } = await supabase.from('user_stats').select('user_id, current_streak').eq('user_id', userId).maybeSingle();
  if (!stats) {
    console.log('  Initializing local hunter stats...');
    await supabase.from('user_stats').upsert({
      user_id: userId,
      current_streak: 7,
      longest_streak: 14,
      total_workouts: 21,
    });
  }
  console.log('  ✓ Hunter dossier verified (Level 25, 7-day streak).');

  // 3. Call local Edge Function
  console.log('\n▶ Step 3: Calling local Edge Function at http://127.0.0.1:54321/functions/v1/ai-coach...');
  const functionUrl = 'http://127.0.0.1:54321/functions/v1/ai-coach';
  const promptMessage = 'Recommend a quick 10-minute training directive for today.';

  const startTime = Date.now();
  const response = await fetch(functionUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${sessionToken}`,
    },
    body: JSON.stringify({
      message: promptMessage,
      history: [],
    }),
  });

  const latency = Date.now() - startTime;
  console.log(`  HTTP Response Status: ${response.status} (${response.statusText}) [${latency}ms]`);

  if (!response.ok) {
    const errorBody = await response.text();
    console.error('❌ Edge Function call failed:');
    console.error(errorBody);
    process.exit(1);
  }

  const result = await response.json();
  console.log('\n✅ [INTEGRATION TEST PASSED]');
  console.log('Response Structure:');
  console.log('  success:', result.success);
  console.log('  hunterContext:', JSON.stringify(result.hunterContext));
  console.log('\nAI Coach Gemini Output:');
  console.log('----------------------------------------------------');
  console.log(result.reply);
  console.log('----------------------------------------------------');
}

runLocalIntegrationTest().catch((err) => {
  console.error('❌ Unhandled error:', err?.message || err);
  process.exit(1);
});
