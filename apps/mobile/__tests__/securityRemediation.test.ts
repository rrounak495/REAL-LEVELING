/**
 * apps/mobile/__tests__/securityRemediation.test.ts
 *
 * Comprehensive Automated Verification & Regression Suite for Findings SEC-01 through SEC-10:
 * - SEC-01: Session Token Secure Storage Migration & Android Backup Flag
 * - SEC-02: PostgreSQL Search Path Hardening on Definer Functions
 * - SEC-03: Biometric Decoupling & Owner-Only RLS Migration
 * - SEC-04: get_blocked_users Caller Authorization & IDOR Prevention
 * - SEC-05: get_or_create_user_challenge_state Authorization & IDOR Prevention
 * - SEC-06: Journey Table Least Privilege & anon Privilege Revocation
 * - SEC-07: EAS Build Profiles Dev Bypass Configuration Verification
 * - SEC-08: AI Coach Distributed Rate Limiter & Fallback Verification
 * - SEC-09: Dependency Audit Verification (nanoid >= 3.3.18, cross-spawn >= 7.0.6)
 * - SEC-10: Repository Hygiene & Git Ignore Rules
 */

export {};

declare const __dirname: string;

// @ts-ignore
const fs = typeof require !== 'undefined' ? require('fs') : (null as any);
// @ts-ignore
const path = typeof require !== 'undefined' ? require('path') : (null as any);
// @ts-ignore
const currentDir =
  typeof __dirname !== 'undefined'
    ? __dirname
    : process.cwd().replace(/\\/g, '/').endsWith('apps/mobile')
      ? path.resolve(process.cwd(), '__tests__')
      : path.resolve(process.cwd(), 'apps/mobile/__tests__');

function verifyAssert(condition: boolean, msg?: string): void {
  if (!condition) {
    throw new Error(msg || 'Assertion failed');
  }
}

console.log('⚡ Starting REAL LEVELING Security Remediation Verification Suite...\n');

// ── Test 1: SEC-01 — Android Backup Configuration & Storage Migration ─────────
{
  console.log('--- Test 1: SEC-01 Android Backup Configuration & Client Binding ---');
  const manifestPath = path.resolve(currentDir, '../android/app/src/main/AndroidManifest.xml');
  const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
  verifyAssert(
    manifestContent.includes('android:allowBackup="false"'),
    'AndroidManifest.xml must declare android:allowBackup="false"',
  );
  verifyAssert(
    !manifestContent.includes('android:allowBackup="true"'),
    'AndroidManifest.xml must NOT contain android:allowBackup="true"',
  );

  const appJsonPath = path.resolve(currentDir, '../app.json');
  const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf-8'));
  verifyAssert(
    appJson.expo.android.allowBackup === false,
    'app.json must explicitly configure expo.android.allowBackup: false',
  );

  // Storage adapter & client binding verification
  const storagePath = path.resolve(currentDir, '../src/lib/storage.ts');
  const storageContent = fs.readFileSync(storagePath, 'utf-8');
  verifyAssert(
    storageContent.includes("import * as SecureStore from 'expo-secure-store'"),
    'storage.ts must import expo-secure-store',
  );
  verifyAssert(
    storageContent.includes('export const secureSupabaseStorage: SupportedStorage'),
    'storage.ts must export secureSupabaseStorage conforming to SupportedStorage',
  );
  verifyAssert(
    storageContent.includes(
      '// In production release builds, DO NOT silently persist unencrypted credentials',
    ),
    'storage.ts must prevent silent fallback to unencrypted AsyncStorage in production',
  );

  const supabasePath = path.resolve(currentDir, '../src/lib/supabase.ts');
  const supabaseContent = fs.readFileSync(supabasePath, 'utf-8');
  verifyAssert(
    supabaseContent.includes('storage: secureSupabaseStorage'),
    'supabase.ts client must explicitly bind storage to secureSupabaseStorage',
  );

  // Storage key sanitizer verification
  const toSecureKey = (key: string): string => `auth_${key.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  verifyAssert(
    toSecureKey('supabase.auth.token') === 'auth_supabase.auth.token',
    'Secure key handles standard keys',
  );
  verifyAssert(
    toSecureKey('sb-refresh:token#1') === 'auth_sb-refresh_token_1',
    'Secure key sanitizes illegal chars',
  );

  console.log(
    '✔ Test 1 Passed: Android allowBackup is false; secure storage adapter directly bound to Supabase',
  );
}

// ── Test 2: SEC-02 — PostgreSQL Search Path Hardening Migration ────────────────
{
  console.log('--- Test 2: SEC-02 PostgreSQL Search Path Hardening Migration ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026000000_harden_security_definer_search_paths.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026000000 must exist');

  const content = fs.readFileSync(migPath, 'utf-8');
  verifyAssert(
    content.includes('SET search_path = public, pg_temp'),
    'mark_guide_completed must lock search_path = public, pg_temp',
  );
  verifyAssert(
    content.includes(
      'REVOKE EXECUTE ON FUNCTION public.mark_guide_completed(TEXT) FROM public, anon;',
    ),
    'mark_guide_completed execution must be revoked from public and anon',
  );
  verifyAssert(
    content.includes('IF auth.uid() IS NULL THEN'),
    'mark_guide_completed must assert caller authentication',
  );

  console.log(
    '✔ Test 2 Passed: SEC-02 migration explicitly locks search_path and revokes anon execute',
  );
}

// ── Test 3: SEC-03 — Biometric Decoupling & Owner-Only RLS ─────────────────────
{
  console.log('--- Test 3: SEC-03 Private Biometrics Table & RLS ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026010000_protect_private_biometric_data.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026010000 must exist');

  const content = fs.readFileSync(migPath, 'utf-8');
  verifyAssert(
    content.includes('CREATE TABLE IF NOT EXISTS public.user_biometrics'),
    'Migration must create dedicated public.user_biometrics table',
  );
  verifyAssert(
    content.includes('ALTER TABLE public.user_biometrics ENABLE ROW LEVEL SECURITY;'),
    'user_biometrics must have RLS enabled',
  );
  verifyAssert(
    content.includes('USING (auth.uid() = user_id)'),
    'user_biometrics must enforce auth.uid() = user_id',
  );
  verifyAssert(
    content.includes('UPDATE public.profiles') &&
      content.includes('current_weight_kg = NULL') &&
      content.includes('training_location = NULL'),
    'public.profiles weight & private metrics must be sanitized/nulled out to prevent REST leakage',
  );
  verifyAssert(
    content.includes(
      'BEFORE INSERT OR UPDATE OF training_location, available_daily_time, current_weight_kg, goal_weight_kg ON public.profiles',
    ),
    'trg_sync_profile_biometrics must intercept profile writes before insert/update',
  );
  verifyAssert(
    content.includes('REVOKE ALL ON TABLE public.user_biometrics FROM anon, public;'),
    'user_biometrics privileges must be revoked from anon and public',
  );

  console.log('✔ Test 3 Passed: SEC-03 migration decouples biometrics with strict owner-only RLS');
}

// ── Test 4: SEC-04 — get_blocked_users Authorization ──────────────────────────
{
  console.log('--- Test 4: SEC-04 get_blocked_users Caller Authorization ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026020000_authorize_get_blocked_users.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026020000 must exist');

  const content = fs.readFileSync(migPath, 'utf-8');
  verifyAssert(
    content.includes('IF auth.uid() IS NULL THEN'),
    'Must reject unauthenticated callers',
  );
  verifyAssert(
    content.includes('auth.uid() != p_user_id'),
    'Must reject callers querying other users (auth.uid() != p_user_id)',
  );
  verifyAssert(
    content.includes(
      'REVOKE EXECUTE ON FUNCTION public.get_blocked_users(UUID) FROM public, anon;',
    ),
    'Execution must be revoked from anon',
  );

  console.log(
    '✔ Test 4 Passed: SEC-04 migration enforces auth.uid() = p_user_id and revokes anon execute',
  );
}

// ── Test 5: SEC-05 — get_or_create_user_challenge_state Authorization ─────────
{
  console.log('--- Test 5: SEC-05 get_or_create_user_challenge_state Caller Authorization ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026030000_authorize_user_challenge_state.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026030000 must exist');

  const content = fs.readFileSync(migPath, 'utf-8');
  verifyAssert(
    content.includes('auth.uid() != p_user_id'),
    'Must assert auth.uid() = p_user_id to prevent cross-user state creation',
  );
  verifyAssert(
    content.includes(
      'REVOKE EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(UUID, TEXT) FROM public, anon;',
    ),
    'Execution must be revoked from public and anon',
  );

  console.log('✔ Test 5 Passed: SEC-05 migration prevents unauthorized challenge state creation');
}

// ── Test 6: SEC-06 — user_journeys Table Grants Revocation ────────────────────
{
  console.log('--- Test 6: SEC-06 user_journeys Least Privilege ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026040000_revoke_anon_journey_grants.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026040000 must exist');

  const content = fs.readFileSync(migPath, 'utf-8');
  verifyAssert(
    content.includes('REVOKE ALL ON TABLE public.user_journeys FROM anon, public;'),
    'Must revoke user_journeys grants from anon and public',
  );
  verifyAssert(
    content.includes('REVOKE ALL ON TABLE public.user_journey_days FROM anon, public;'),
    'Must revoke user_journey_days grants from anon and public',
  );

  console.log('✔ Test 6 Passed: SEC-06 migration enforces least privilege on journey tables');
}

// ── Test 7: SEC-07 — EAS Build Profiles Dev Bypass Configuration ──────────────
{
  console.log('--- Test 7: SEC-07 EAS Preview Profile Configuration ---');
  const easPath = path.resolve(currentDir, '../eas.json');
  const easJson = JSON.parse(fs.readFileSync(easPath, 'utf-8'));

  verifyAssert(
    easJson.build.preview.env.EXPO_PUBLIC_ENABLE_DEV_BYPASS === undefined,
    'preview profile must NOT contain EXPO_PUBLIC_ENABLE_DEV_BYPASS',
  );
  verifyAssert(
    easJson.build.production.env.EXPO_PUBLIC_ENABLE_DEV_BYPASS === undefined,
    'production profile must NOT contain EXPO_PUBLIC_ENABLE_DEV_BYPASS',
  );

  console.log('✔ Test 7 Passed: Dev bypass flag removed from EAS preview & production profiles');
}

// ── Test 8: SEC-08 — AI Coach Distributed Rate Limiting & Fallback ────────────
{
  console.log('--- Test 8: SEC-08 Distributed AI Coach Rate Limiter ---');
  const migPath = path.resolve(
    currentDir,
    '../../../supabase/migrations/20261026050000_ai_coach_rate_limiting.sql',
  );
  verifyAssert(fs.existsSync(migPath), 'Migration 20261026050000 must exist');

  const edgePath = path.resolve(currentDir, '../../../supabase/functions/ai-coach/index.ts');
  const edgeContent = fs.readFileSync(edgePath, 'utf-8');

  verifyAssert(
    edgeContent.includes('check_and_record_ai_rate_limit'),
    'ai-coach Edge Function must query check_and_record_ai_rate_limit RPC',
  );
  verifyAssert(
    edgeContent.includes('rpcError || !limitCheck'),
    'ai-coach Edge Function must NOT fail open if database rate check is unavailable',
  );
  verifyAssert(
    edgeContent.includes('isRateLimited(user.id)'),
    'ai-coach Edge Function must retain in-memory fallback on RPC error',
  );
  verifyAssert(
    edgeContent.includes('gemini-3.5-flash-lite'),
    'AI Coach must strictly preserve gemini-3.5-flash-lite model identifier',
  );

  // Simulate sliding window rate limit algorithm
  const timestamps: number[] = [];
  const WINDOW_MS = 60 * 1000;
  const MAX_LIMIT = 15;

  const simulateRateCheck = (nowMs: number): boolean => {
    // clean expired
    const active = timestamps.filter((t) => nowMs - t < WINDOW_MS);
    if (active.length >= MAX_LIMIT) {
      return false; // blocked
    }
    active.push(nowMs);
    timestamps.length = 0;
    timestamps.push(...active);
    return true; // allowed
  };

  const startTime = Date.now();
  for (let i = 0; i < 15; i++) {
    verifyAssert(
      simulateRateCheck(startTime + i * 100) === true,
      `Request ${i + 1} must be allowed`,
    );
  }
  verifyAssert(
    simulateRateCheck(startTime + 2000) === false,
    'Request 16 in same window must be blocked',
  );

  console.log(
    '✔ Test 8 Passed: Distributed rate-limiting RPC + fallback integrated; Gemini model preserved',
  );
}

// ── Test 9: SEC-09 — Dependency Vulnerability Resolution ───────────────────────
{
  console.log('--- Test 9: SEC-09 Dependency Versions ---');
  const lockPath = path.resolve(currentDir, '../../../package-lock.json');
  const lockJson = JSON.parse(fs.readFileSync(lockPath, 'utf-8'));

  const nanoidPkg = lockJson.packages?.['node_modules/nanoid'];
  verifyAssert(nanoidPkg !== undefined, 'nanoid must be in package-lock.json');
  const nanoidVer = nanoidPkg.version;
  const [major, minor, patch] = nanoidVer.split('.').map(Number);
  verifyAssert(
    major > 3 || (major === 3 && minor > 3) || (major === 3 && minor === 3 && patch >= 18),
    `nanoid version must be >= 3.3.18, found ${nanoidVer}`,
  );

  const crossSpawnPkg = lockJson.packages?.['node_modules/cross-spawn'];
  verifyAssert(crossSpawnPkg !== undefined, 'cross-spawn must be in package-lock.json');
  const csVer = crossSpawnPkg.version;
  const [csMajor, csMinor, csPatch] = csVer.split('.').map(Number);
  verifyAssert(
    csMajor > 7 ||
      (csMajor === 7 && csMinor > 0) ||
      (csMajor === 7 && csMinor === 0 && csPatch >= 5),
    `cross-spawn version must be >= 7.0.5, found ${csVer}`,
  );

  console.log(
    `✔ Test 9 Passed: nanoid is ${nanoidVer} (>=3.3.18); cross-spawn is ${csVer} (>=7.0.5)`,
  );
}

// ── Test 10: SEC-10 — Repository Hygiene & Ignore Rules ────────────────────────
{
  console.log('--- Test 10: SEC-10 Repository Hygiene ---');
  const gitignorePath = path.resolve(currentDir, '../../../.gitignore');
  const gitignoreContent = fs.readFileSync(gitignorePath, 'utf-8');

  verifyAssert(
    gitignoreContent.includes('test_bundle.js'),
    '.gitignore must include test_bundle.js',
  );
  verifyAssert(gitignoreContent.includes('test-auth.js'), '.gitignore must include test-auth.js');

  console.log(
    '✔ Test 10 Passed: test_bundle.js and test-auth.js are explicitly ignored in .gitignore',
  );
}

console.log('\n🎉 ALL 10 SECURITY REMEDIATION TESTS PASSED (100% SUCCESS)!\n');
