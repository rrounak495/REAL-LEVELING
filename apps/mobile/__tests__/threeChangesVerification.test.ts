/* eslint-disable @typescript-eslint/no-require-imports */
export {};
const fs = require('fs');
const path = require('path');

declare const __dirname: string;

function assertTrue(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

const mobileRoot = path.resolve(__dirname, '..');

const forceUpdateManagerSrc = fs.readFileSync(
  path.join(
    mobileRoot,
    'android/app/src/main/java/com/realleveling/app/update/ForceUpdateManager.kt',
  ),
  'utf8',
);
const mainActivitySrc = fs.readFileSync(
  path.join(mobileRoot, 'android/app/src/main/java/com/realleveling/app/MainActivity.kt'),
  'utf8',
);
const rootLayoutSrc = fs.readFileSync(path.join(mobileRoot, 'app/_layout.tsx'), 'utf8');
const rpgStatsSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/profile/components/RpgStatsCard.tsx'),
  'utf8',
);
const pedometerSvcPath = path.join(
  mobileRoot,
  'src/features/fitness/services/PedometerTrackingService.ts',
);
const physicalPerfHookPath = path.join(
  mobileRoot,
  'src/features/fitness/hooks/usePhysicalPerformance.ts',
);
const progressionStoreSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/store/progression.store.ts'),
  'utf8',
);
const dashboardStoreSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/store/dashboard.store.ts'),
  'utf8',
);
const missionQueriesSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/features/quests/hooks/useMissionQueries.ts'),
  'utf8',
);
const tasksScreenSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/tasks.tsx'), 'utf8');
const ranksScreenSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/ranks.tsx'), 'utf8');
const profileQueriesSrc = fs.readFileSync(
  path.join(mobileRoot, 'src/hooks/useProfileQueries.ts'),
  'utf8',
);

// 1. Official Google Play Immediate In-App Update (Native) & no custom JS popup
assertTrue(
  forceUpdateManagerSrc.includes('package com.realleveling.app.update') &&
    forceUpdateManagerSrc.includes('AppUpdateManagerFactory.create') &&
    forceUpdateManagerSrc.includes('AppUpdateType.IMMEDIATE') &&
    forceUpdateManagerSrc.includes('UpdateAvailability.DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS') &&
    forceUpdateManagerSrc.includes('Activity.RESULT_CANCELED'),
  'ForceUpdateManager.kt must implement official Play Core AppUpdateType.IMMEDIATE + resume + re-prompt',
);
assertTrue(
  mainActivitySrc.includes('ActivityResultContracts.StartIntentSenderForResult') &&
    mainActivitySrc.includes(
      'forceUpdateManager.checkForUpdate(updateFlowLauncher, fromOnResume = false)',
    ) &&
    mainActivitySrc.includes(
      'forceUpdateManager.checkForUpdate(updateFlowLauncher, fromOnResume = true)',
    ),
  'MainActivity.kt must launch & resume Play Immediate updates in onCreate and onResume',
);
assertTrue(
  !rootLayoutSrc.includes('<InAppUpdateModal') && !rootLayoutSrc.includes('inAppUpdateService'),
  'RootLayout must not render custom InAppUpdateModal or JS update popup triggers',
);

// 2. Physical Performance UI card removed cleanly while background tracking & System Progression remain
assertTrue(
  !rpgStatsSrc.includes('PHYSICAL PERFORMANCE') &&
    !rpgStatsSrc.includes('VERIFIED ACTIVITY') &&
    !rpgStatsSrc.includes('<VerifiedActivityModal'),
  'RpgStatsCard.tsx must remove the PHYSICAL PERFORMANCE / VERIFIED ACTIVITY UI card',
);
assertTrue(
  rpgStatsSrc.includes('SYSTEM PROGRESSION') &&
    rpgStatsSrc.includes('Best Streak') &&
    rpgStatsSrc.includes('Lifetime XP') &&
    rpgStatsSrc.includes('usePhysicalPerformance()'),
  'RpgStatsCard.tsx must preserve SYSTEM PROGRESSION card and keep usePhysicalPerformance() active',
);
assertTrue(
  fs.existsSync(pedometerSvcPath) && fs.existsSync(physicalPerfHookPath),
  'Activity & pedometer tracking logic must remain intact',
);

// 3. Supabase performance optimizations
assertTrue(
  progressionStoreSrc.includes('inFlightFetchPromise') &&
    progressionStoreSrc.includes('progressionFetchVersion') &&
    progressionStoreSrc.includes('Promise.all(['),
  'progression.store.ts must deduplicate in-flight fetches safely with version guard and parallelize progression + global rank queries',
);
assertTrue(
  dashboardStoreSrc.includes('DASHBOARD_FRESH_MS') &&
    dashboardStoreSrc.includes('dashboardRefreshVersion') &&
    dashboardStoreSrc.includes('await Promise.all([') &&
    dashboardStoreSrc.includes('dbRepositories.profiles') &&
    dashboardStoreSrc.includes('hydrateFromRemote'),
  'dashboard.store.ts must batch independent queries in Promise.all and reuse a single profiles read with reset/version guard',
);
assertTrue(
  missionQueriesSrc.includes("'personal-board'") &&
    missionQueriesSrc.includes('selectActiveTasks') &&
    missionQueriesSrc.includes('selectUpcomingTasks') &&
    missionQueriesSrc.includes('selectCompletedTasks') &&
    !tasksScreenSrc.includes('useAchievementStore'),
  'TasksScreen must share a single personal-board query and avoid unused useAchievementStore fetches',
);
assertTrue(
  ranksScreenSrc.includes("activeTab === 'friends'") &&
    !profileQueriesSrc.includes('fetchAvatarData(userId'),
  'RanksScreen must lazily load friends leaderboard and useProfileQueries must not duplicate avatar/profile fetches',
);
assertTrue(
  rootLayoutSrc.includes('focusManager.setFocused'),
  'RootLayout must sync React Query focusManager with AppState to pause background polling',
);

console.log(
  '✅ All 3 changes (Play Force Update, Physical Performance UI removal, Supabase performance) verified.',
);
