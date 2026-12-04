/* eslint-disable @typescript-eslint/no-require-imports */
import {
  GOOGLE_TEST_ANDROID_ADAPTIVE_BANNER_ID,
  GOOGLE_TEST_ANDROID_APP_ID,
  GOOGLE_TEST_ANDROID_INTERSTITIAL_ID,
  INTERSTITIAL_COOLDOWN_MS,
  INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION,
  resolveAdRuntimeConfig,
  VERIFIED_ADMOB_APP_ID,
  VERIFIED_COACH_BANNER_AD_UNIT_ID,
  VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID,
} from '../src/services/ads/adConfigLogic';
import { InterstitialFrequencyController } from '../src/services/ads/interstitialFrequencyController';

export {};
const fs = require('fs');
const path = require('path');
declare const __dirname: string;

function assertEqual<T>(actual: T, expected: T, message?: string): void {
  if (actual !== expected) {
    throw new Error(
      message ?? `Assertion failed: expected ${String(expected)}, got ${String(actual)}`,
    );
  }
}

function assertTrue(condition: boolean, message?: string): void {
  if (!condition) {
    throw new Error(message ?? 'Assertion failed: expected true');
  }
}

function runAdMobIntegrationTests(): void {
  // 1. Exact verified production IDs match official AdMob account
  assertEqual(VERIFIED_ADMOB_APP_ID, 'ca-app-pub-4629729099182915~6705838019');
  assertEqual(VERIFIED_COACH_BANNER_AD_UNIT_ID, 'ca-app-pub-4629729099182915/5231928065');
  assertEqual(VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID, 'ca-app-pub-4629729099182915/6545009739');

  // 2. Debug config uses Google official Test App ID & Test Units (even if production overrides exist)
  const debugConfig = resolveAdRuntimeConfig(true, 'android', {
    coachBannerId: VERIFIED_COACH_BANNER_AD_UNIT_ID,
    rankInterstitialId: VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID,
  });
  assertEqual(debugConfig.environment, 'debug');
  assertEqual(debugConfig.isTestAds, true);
  assertEqual(debugConfig.appId, GOOGLE_TEST_ANDROID_APP_ID);
  assertEqual(debugConfig.coachBannerAdUnitId, GOOGLE_TEST_ANDROID_ADAPTIVE_BANNER_ID);
  assertEqual(debugConfig.rankInterstitialAdUnitId, GOOGLE_TEST_ANDROID_INTERSTITIAL_ID);

  // 3. Release config resolves to verified production App ID & Unit IDs
  const releaseConfig = resolveAdRuntimeConfig(false, 'android');
  assertEqual(releaseConfig.environment, 'release');
  assertEqual(releaseConfig.isTestAds, false);
  assertEqual(releaseConfig.appId, VERIFIED_ADMOB_APP_ID);
  assertEqual(releaseConfig.coachBannerAdUnitId, VERIFIED_COACH_BANNER_AD_UNIT_ID);
  assertEqual(releaseConfig.rankInterstitialAdUnitId, VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID);

  // 4. Malformed env overrides fall back safely to verified release constants (never blank/truncated)
  const fallbackReleaseConfig = resolveAdRuntimeConfig(false, 'android', {
    coachBannerId: 'invalid-unit',
    rankInterstitialId: '',
  });
  assertEqual(fallbackReleaseConfig.coachBannerAdUnitId, VERIFIED_COACH_BANNER_AD_UNIT_ID);
  assertEqual(
    fallbackReleaseConfig.rankInterstitialAdUnitId,
    VERIFIED_RANK_INTERSTITIAL_AD_UNIT_ID,
  );

  // 5. Frequency cap constants match requirements (5 min cooldown, max 2/session)
  assertEqual(INTERSTITIAL_COOLDOWN_MS, 300_000);
  assertEqual(INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION, 2);

  // 6. Interstitial safety & frequency cap behavior
  const controller = new InterstitialFrequencyController();
  const baseTime = 1_700_000_000_000;

  // Blocked if consent not verified
  const unconsented = controller.canShow(baseTime, {
    isConsentReady: false,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertEqual(unconsented.allowed, false);
  if (!unconsented.allowed) {
    assertEqual(unconsented.reason, 'consent_not_ready');
  }

  // Blocked if no-fill / offline (ad not loaded)
  const noFill = controller.canShow(baseTime, {
    isConsentReady: true,
    isAdLoaded: false,
    isAppActive: true,
  });
  assertEqual(noFill.allowed, false);
  if (!noFill.allowed) {
    assertEqual(noFill.reason, 'ad_not_loaded');
  }

  // Blocked during active Boss Battle / countdown
  const inBattle = controller.canShow(baseTime, {
    isConsentReady: true,
    isAdLoaded: true,
    isBattleActive: true,
    isAppActive: true,
  });
  assertEqual(inBattle.allowed, false);
  if (!inBattle.allowed) {
    assertEqual(inBattle.reason, 'battle_active');
  }

  // Blocked when app is backgrounded
  const backgrounded = controller.canShow(baseTime, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: false,
  });
  assertEqual(backgrounded.allowed, false);
  if (!backgrounded.allowed) {
    assertEqual(backgrounded.reason, 'app_not_active');
  }

  // First impression allowed when all gates pass
  const firstCheck = controller.canShow(baseTime, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
    isBattleActive: false,
    isShowing: false,
  });
  assertTrue(firstCheck.allowed, 'First placement A/B transition must be allowed when ready');
  controller.recordImpression(baseTime);
  assertEqual(controller.getImpressionsCount(), 1);

  // Consecutive impression blocked immediately (cooldown active)
  const immediateRetry = controller.canShow(baseTime + 10_000, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertEqual(immediateRetry.allowed, false);
  if (!immediateRetry.allowed) {
    assertEqual(immediateRetry.reason, 'cooldown_active');
  }

  // Blocked at 4m 59s
  const beforeCooldownExpires = controller.canShow(baseTime + INTERSTITIAL_COOLDOWN_MS - 1, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertEqual(beforeCooldownExpires.allowed, false);
  if (!beforeCooldownExpires.allowed) {
    assertEqual(beforeCooldownExpires.reason, 'cooldown_active');
  }

  // Allowed at exact 5m 00s boundary for second impression
  const atCooldownBoundary = controller.canShow(baseTime + INTERSTITIAL_COOLDOWN_MS, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertTrue(atCooldownBoundary.allowed, 'Second impression must unlock after 5 minutes');
  controller.recordImpression(baseTime + INTERSTITIAL_COOLDOWN_MS);
  assertEqual(controller.getImpressionsCount(), 2);

  // Third impression strictly blocked for remainder of session even 10 hours later
  const thirdAttempt = controller.canShow(baseTime + 10 * 60 * 60 * 1000, {
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertEqual(thirdAttempt.allowed, false);
  if (!thirdAttempt.allowed) {
    assertEqual(thirdAttempt.reason, 'session_cap_reached');
  }

  // Overlap guard prevents showing while another ad is already displayed
  controller.resetSession();
  const overlapAttempt = controller.canShow(baseTime, {
    isShowing: true,
    isConsentReady: true,
    isAdLoaded: true,
    isAppActive: true,
  });
  assertEqual(overlapAttempt.allowed, false);
  if (!overlapAttempt.allowed) {
    assertEqual(overlapAttempt.reason, 'already_showing');
  }

  // 7. Native Android, Expo app.json & exclusive AdMob placement audit
  const mobileRoot = path.resolve(__dirname, '..');
  const appJson = JSON.parse(fs.readFileSync(path.join(mobileRoot, 'app.json'), 'utf8'));
  const buildGradle = fs.readFileSync(path.join(mobileRoot, 'android/app/build.gradle'), 'utf8');
  const mainManifest = fs.readFileSync(
    path.join(mobileRoot, 'android/app/src/main/AndroidManifest.xml'),
    'utf8',
  );
  const coachBannerSrc = fs.readFileSync(
    path.join(mobileRoot, 'src/components/ads/CoachBannerAd.tsx'),
    'utf8',
  );
  const rootLayoutSrc = fs.readFileSync(path.join(mobileRoot, 'app/_layout.tsx'), 'utf8');
  const feedSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/feed.tsx'), 'utf8');
  const coachChatSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/coach-chat.tsx'), 'utf8');
  const ranksSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/(tabs)/ranks.tsx'), 'utf8');
  const rankModalSrc = fs.readFileSync(
    path.join(mobileRoot, 'src/features/leaderboard/components/LeaderboardUserActionModal.tsx'),
    'utf8',
  );
  const friendProfileSrc = fs.readFileSync(
    path.join(mobileRoot, 'app/(app)/profile/[id].tsx'),
    'utf8',
  );
  const bossBattleSrc = fs.readFileSync(path.join(mobileRoot, 'app/(app)/boss/[id].tsx'), 'utf8');

  assertEqual(appJson.expo.android.package, 'com.realleveling.app');
  assertEqual(appJson.expo.version, '1.0.18');
  assertEqual(appJson.expo.android.versionCode, 19);
  const admobPlugin = appJson.expo.plugins.find(
    (p: unknown) => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads',
  );
  assertTrue(Boolean(admobPlugin), 'react-native-google-mobile-ads plugin must be configured');
  assertEqual(admobPlugin[1].androidAppId, VERIFIED_ADMOB_APP_ID);

  assertTrue(
    buildGradle.includes(`ADMOB_APP_ID: "${GOOGLE_TEST_ANDROID_APP_ID}"`),
    'Debug buildType must use Google official test App ID',
  );
  assertTrue(
    buildGradle.includes(`'${VERIFIED_ADMOB_APP_ID}'`),
    'Release buildType must use official production AdMob App ID',
  );

  const manifestAppIdMatches =
    mainManifest.match(/com\.google\.android\.gms\.ads\.APPLICATION_ID/g) ?? [];
  assertEqual(manifestAppIdMatches.length, 1);
  assertTrue(
    mainManifest.includes('android:value="${ADMOB_APP_ID}"'),
    'AndroidManifest.xml must bind AdMob APPLICATION_ID via ADMOB_APP_ID manifestPlaceholder',
  );

  // Confirm old production IDs are absent across app & native files
  const filesToScan = [
    path.join(mobileRoot, 'app.json'),
    path.join(mobileRoot, 'android/app/build.gradle'),
    path.join(mobileRoot, 'android/app/src/main/AndroidManifest.xml'),
    path.join(mobileRoot, 'src/services/ads/adConfigLogic.ts'),
  ];
  const oldTokens = ['8333931204234127', '7348794287', '9472268437', '5457128112'];
  for (const filePath of filesToScan) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const token of oldTokens) {
      assertTrue(!content.includes(token), `Old AdMob ID token ${token} found in ${filePath}`);
    }
  }

  // Confirm Coach banner + Rank interstitial placements are intact and app open never shows ads
  assertTrue(
    feedSrc.includes('<CoachBannerAd') && coachChatSrc.includes('<CoachBannerAd'),
    'Coach sections must render CoachBannerAd',
  );
  assertTrue(
    coachBannerSrc.includes('useFocusEffect') &&
      coachBannerSrc.includes('onAdFailedToLoad') &&
      coachBannerSrc.includes('onAdLoaded'),
    'CoachBannerAd must handle focus, load, and failure states',
  );
  assertTrue(
    ranksSrc.includes('interstitialAdManager.preload()') &&
      rankModalSrc.includes("maybeShowAndContinue('rank_leaderboard_action_exit'") &&
      friendProfileSrc.includes("maybeShowAndContinue('rank_friend_profile_exit'") &&
      bossBattleSrc.includes('setBattleActive(true)') &&
      !rootLayoutSrc.includes('maybeShowAndContinue'),
    'Rank interstitial must preload cleanly, show only at Rank transitions, block during battles, and never trigger on launch',
  );

  console.warn('✅ All AdMob configuration, debug/release isolation & frequency cap tests passed.');
}

runAdMobIntegrationTests();
