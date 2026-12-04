# REAL LEVELING — Production AdMob Integration Report

**Platform:** Android (Expo SDK `~57.0.11`, React Native `0.86.2`, New Architecture enabled)  
**Distribution Track:** Google Play Closed Testing  
**SDK & Version Used:** `react-native-google-mobile-ads@17.4.0` (with bundled Google Mobile Ads & UMP Consent SDK)  
**Date:** 2026-11-26  

---

## 1. Exact Files Created & Modified

### Created
- `apps/mobile/src/services/ads/adConfigLogic.ts` — Pure debug/release AdMob ID resolution (`resolveAdRuntimeConfig`), frequency cap constants (`INTERSTITIAL_COOLDOWN_MS = 300000`, `INTERSTITIAL_MAX_IMPRESSIONS_PER_SESSION = 2`), and format validation.
- `apps/mobile/src/services/ads/adConfig.ts` — Runtime wrapper calling `resolveAdRuntimeConfig(__DEV__, Platform.OS, ...)`.
- `apps/mobile/src/services/ads/adConsentService.ts` — Google UMP (`AdsConsent`) + `mobileAds().setRequestConfiguration()` + `mobileAds().initialize()` singleton with offline/timeout safety.
- `apps/mobile/src/services/ads/interstitialFrequencyController.ts` — Pure deterministic session cap, 5-minute cooldown, overlap, active-battle, consent, and foreground gates.
- `apps/mobile/src/services/ads/InterstitialAdManager.ts` — Shared singleton interstitial loader, impression tracker, listener cleanup, and non-blocking `maybeShowAndContinue` orchestrator.
- `apps/mobile/src/components/ads/CoachBannerAd.tsx` — Reserved-height adaptive banner component (`BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER`) gated by focus, foreground state, keyboard visibility, and UMP consent.
- `apps/mobile/__tests__/admobIntegration.test.ts` — Automated unit test suite for verified IDs, debug/release isolation, and frequency caps/safety gates.

### Modified
- `apps/mobile/package.json` & root `package-lock.json` — Added `react-native-google-mobile-ads: ^17.4.0`.
- `apps/mobile/app.json` — Configured `react-native-google-mobile-ads` Expo plugin (`androidAppId`, `delayAppMeasurementInit: true`, `optimizeInitialization: true`, `optimizeAdLoading: true`).
- `apps/mobile/android/app/build.gradle` — Configured `manifestPlaceholders.ADMOB_APP_ID` separately for `debug` (`ca-app-pub-3940256099942544~3347511713`) and `release` (`ca-app-pub-8333931204234127~5457128112`).
- `apps/mobile/android/app/src/main/AndroidManifest.xml` — Added `com.google.android.gms.ads.APPLICATION_ID` (`${ADMOB_APP_ID}`), `DELAY_APP_MEASUREMENT_INIT=true`, `OPTIMIZE_INITIALIZATION=true`, and `OPTIMIZE_AD_LOADING=true`.
- `apps/mobile/app/_layout.tsx` — Starts `interstitialAdManager` and initializes UMP consent + MobileAds SDK after `isAppReady && splashFinished`, with foreground retry if offline at launch.
- `apps/mobile/app/(app)/(tabs)/feed.tsx` — Renders `<CoachBannerAd />` on the Coach Home tab right above `FloatingTabBar` and below the input capsule, collapsing cleanly when the soft keyboard opens.
- `apps/mobile/app/(app)/coach-chat.tsx` — Renders `<CoachBannerAd />` below the bottom input capsule inside safe area insets on Coach Chat, hiding on keyboard open.
- `apps/mobile/app/(app)/(tabs)/ranks.tsx` — Preloads interstitial inventory on Ranks mount (`never` shows on screen open).
- `apps/mobile/src/features/leaderboard/components/LeaderboardUserActionModal.tsx` — Triggers Placement A (`rank_leaderboard_action_exit`) when dismissing after a completed friend action.
- `apps/mobile/src/features/leaderboard/components/FriendsTabSection.tsx` & `apps/mobile/app/(app)/profile/[id].tsx` — Marks Rank-originated profile visits (`?source=ranks`) and triggers Placement B (`rank_friend_profile_exit`) when returning after social action or `>= 3s` profile inspection.
- `apps/mobile/app/(app)/boss/[id].tsx` — Locks `interstitialAdManager.setBattleActive(true)` while an active Boss Battle countdown/view is open.
- `apps/mobile/src/features/legal/screens/PrivacyPolicyScreen.tsx` — Adds an **Ad Privacy Choices** button calling `AdsConsent.showPrivacyOptionsForm()` only when `privacyOptionsRequired === true` under UMP.

---

## 2. Banner Placement Verification (Coach Section)

- **Scope:** Rendered exclusively in `apps/mobile/app/(app)/(tabs)/feed.tsx` and `apps/mobile/app/(app)/coach-chat.tsx`. Never rendered on Home, Tasks, Ranks, Profile, Inventory, or Boss screens.
- **Single-Instance Focus Guard:** `CoachBannerAd.tsx` uses Expo Router's `useFocusEffect`, so switching tabs or pushing `/coach-chat` mounts/activates `<BannerAd>` only on the currently focused Coach screen.
- **Layout & Keyboard Protection:** Reserves `60px` (`RESERVED_BANNER_HEIGHT`) below the message input and above `FloatingTabBar` / safe-area bottom inset to avoid layout jumping, uses `BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER`, handles `onAdFailedToLoad` gracefully without crashing, and unmounts (`return null`) while `isKeyboardVisible === true` so the keyboard, chat messages, follow-up chips, input field, and send button are never covered.

---

## 3. Interstitial Trigger & Frequency Cap Verification (Rank Section)

- **Placement A (`rank_leaderboard_action_exit`):** Global Leaderboard → tap user → open `LeaderboardUserActionModal` → complete a friend action (`Add Friend`, `Accept Request`, `Decline Request`, or `Unfriend`) → close/dismiss modal back to Global Leaderboard. Simply opening and closing without completing an action never triggers an ad.
- **Placement B (`rank_friend_profile_exit`):** Friends Leaderboard → tap a friend (`?source=ranks`) → complete Follow / Add Friend or inspect profile for `>= 3000 ms` → tap header Back / hardware Back back to Ranks.
- **No-Interruption Guarantees:**
  - Zero ads on app launch or Ranks screen open (`ranks.tsx` only calls `preload()`).
  - Active Boss Battles acquire `setBattleActive(true)` in `boss/[id].tsx`, blocking interstitial display.
  - Every blocked/capped/unloaded/offline/error path invokes `onContinue()` synchronously once so navigation is never blocked.
- **Frequency Cap Verified:** Enforced in `interstitialFrequencyController.ts` and verified by automated unit tests (`admobIntegration.test.ts`):
  - **1 ad per 5 minutes (`300,000 ms`)** — blocked at `+10s` and `4m59s`, allowed at `+5m00s`.
  - **2 impressions max per session** — 3rd attempt blocked even `+10h` later (`session_cap_reached`).
  - Preloads next interstitial on `AdEventType.CLOSED` only while `< 2` session impressions.

---

## 4. Privacy & Consent (UMP) Status

- **Existing Disclosures Audited:** Found in-app `PrivacyPolicyScreen` (`https://realleveling.com/privacy`), friend profile visibility toggle, and contact links (`rrounak495@gmail.com`, `reallevling@gmail.com`). No pre-existing UMP or AdMob SDK existed.
- **UMP Consent Gate Integrated:**
  - Native `DELAY_APP_MEASUREMENT_INIT=true` prevents premature automatic measurement before JS runs consent checks.
  - `adConsentService.initializeAndGatherConsent()` calls `AdsConsent.gatherConsent()`, checks `consentInfo.canRequestAds` and `getUserChoices()` / `getGdprApplies()`, and configures `requestNonPersonalizedAdsOnly` before `mobileAds().initialize()`.
  - If offline or consent is not obtained (`canRequestAds === false`), ad requests are withheld without crashing and retried automatically when the app returns to foreground.
  - EEA / regulated users with `privacyOptionsRequired === true` get an **Ad Privacy Choices** entrypoint in `PrivacyPolicyScreen`.

---

## 5. Debug vs. Release Build Verification

### Verified Compiled Manifests (via Gradle)
- **Debug (`debug/processDebugMainManifest/AndroidManifest.xml`):**
  - `com.google.android.gms.ads.APPLICATION_ID` = **`ca-app-pub-3940256099942544~3347511713`** (Google Official Android Test App ID).
  - Runtime `__DEV__ = true` unit IDs: Banner = `ca-app-pub-3940256099942544/9214589741`, Interstitial = `ca-app-pub-3940256099942544/1033173712`.
- **Release (`release/processReleaseMainManifest/AndroidManifest.xml`):**
  - `com.google.android.gms.ads.APPLICATION_ID` = **`ca-app-pub-8333931204234127~5457128112`**.
  - Runtime `__DEV__ = false` unit IDs: Coach Banner = `ca-app-pub-8333931204234127/7348794287`, Rank Interstitial = `ca-app-pub-8333931204234127/9472268437`.
- **Signing Hygiene:** Signing credentials remain untouched in local `signing.properties` / environment variables; no secrets were added or committed.

---

## 6. Automated Tests & Build Results

1. **TypeScript (`npx tsc --noEmit --project tsconfig.json`):** **0 errors** (passed after final edit).
2. **ESLint (`npx eslint --quiet .`):** **0 errors** (passed after final edit; 4 pre-existing `no-explicit-any`/`exhaustive-deps` warnings remain in untouched sections of `app/(app)/profile/[id].tsx`).
3. **Unit Tests (after final edit):**
   - `npx tsx __tests__/admobIntegration.test.ts` — **PASSED** (verified IDs, debug/release isolation, fallback safety, consent/offline/battle/overlap gates, 5-minute cooldown, and 2/session cap).
   - `npx tsx __tests__/ai_coach.test.ts` — **PASSED** (all 9 AI Coach tests + 0 exposed keys across 475 client files).
   - `npx tsx __tests__/RankEngine.test.ts` — **PASSED**.
4. **Android Native Compilation & Manifest Merging:**
   - Executed `./gradlew.bat :app:processDebugMainManifest :app:processReleaseMainManifest :app:compileDebugJavaWithJavac :app:compileReleaseJavaWithJavac` — **`BUILD SUCCESSFUL` in 7m 14s** (`773` actionable tasks).
5. **Scope Limitation (Manual Device UI Test):**
   - Full on-device test-ad rendering, keyboard tap check, and release `.aab`/`.apk` installation on a physical Android phone were **not** run inside this headless environment; runtime rendering in debug APK should be visually checked on your Android test device (`npx expo run:android`).

---

## 7. Remaining Publishing & Ad-Serving Checklist (Closed Testing → Production)

1. **AdMob Console Review & `app-ads.txt`:** Real production ads (`ca-app-pub-8333931204234127/...`) will only fill reliably after Google AdMob links and approves the Play Store listing (Apps in Closed Testing often receive limited/no production fill until Play Store visibility + AdMob review complete). Host `app-ads.txt` on `realleveling.com` matching publisher `pub-8333931204234127`.
2. **Play Console Declarations:** Update Google Play Console **Data Safety** (declare Advertising ID / Device ID usage & Advertising/Analytics purposes via Google Mobile Ads SDK), **App Content → Ads declaration** ("Yes, my app contains ads"), and ensure `https://realleveling.com/privacy` discloses Google AdMob & Advertising ID usage.
3. **UMP GDPR / US State Message:** Configure a European/US Privacy & Messaging consent message for `ca-app-pub-8333931204234127` in AdMob Console if distributing in EEA/UK/regulated US states.
4. **Device Validation:** Install a Debug APK (`gradlew assembleDebug`) on Android to confirm Google Test Ads fill on Coach (`feed` & `coach-chat`) and Rank Placements A/B before building your next signed Release AAB (`gradlew bundleRelease`).
