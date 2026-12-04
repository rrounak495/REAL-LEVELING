# REAL LEVELING — Final Production Release Report

**Package:** `com.realleveling.app`  
**Version:** `1.0.17` (`versionCode: 18`)  
**Date:** 2026-11-27  

---

## 1. Coach Send Arrow Root Cause & Exact Fix

### Root Cause
Inspecting `apps/mobile/babel.config.js` (`jsxImportSource: 'nativewind'`) and `node_modules/react-native-css-interop/src/runtime/native/native-interop.ts` / `render-component.tsx` proved why the arrow disappeared in Light Mode:
1. NativeWind's `cssInterop(Pressable, { className: 'style' })` intercepts every `<Pressable>` JSX element.
2. In `apps/mobile/app/(app)/(tabs)/feed.tsx` and `apps/mobile/app/(app)/coach-chat.tsx`, `sendButton` passed a **function** `style={({ pressed }) => [...]}` directly to `<Pressable>`.
3. `collectInlineRules` treated that function as an inline style declaration, spread `{ ...fn } -> {}`, and `renderComponent` overwrote `props.style` with `{}`.
4. Consequently, the `40×40` circular button (`#E8ECF4` disabled / `#7138D4` Light active / `#8B3CF7` Dark active) **never rendered**:
   - Empty input (Light): muted `#64748B` `<ArrowUp>` drew directly on `#FFFFFF`.
   - `"Hii"` typed (Light): `<ArrowUp>` turned `#FFFFFF` directly on `#FFFFFF` with no purple circle — disappearing completely.

### Exact Fix
- Replaced function-form `style` on `<Pressable>` with a static `StyleSheet` hit-target (`styles.sendButtonHitTarget`, permanently mounted) wrapping `{({ pressed }) => <View style={[styles.sendButton, ...]} />}` in both `feed.tsx` and `coach-chat.tsx` (and on `FOLLOW_UP_CHIPS` in `coach-chat.tsx`).
- Implemented persistent Light & Dark states for empty (`#E8ECF4`/`#D5DCE8` + `#64748B`, `#1D1836`/`#2E2652` + `#8E8EA8`), active (`#7138D4` / `#8B3CF7` + `#FFFFFF`), loading (`ActivityIndicator` + concurrency guard), and error preservation (`sendErrorBanner` + Retry).

---

## 2. All Bugs Discovered & Fixed Across Phases 2–3
- **P0 (`supabase/functions/ai-coach/index.ts`, `AICoachService.ts`):** Removed untrusted `x-supabase-url`/`apikey` auth & SSRF bypass; verifies JWT exclusively against server `SUPABASE_URL`/`SUPABASE_ANON_KEY`.
- **P1 (`auth.store.ts`):** Removed raw `session`/`user` persistence from unencrypted AsyncStorage (kept only `isOnboarded`; tokens stay strictly in `SecureStore`); fixed `signOut` type + `try/finally`.
- **P1 (`apps/mobile/.easignore`):** Excluded `.env*`, `credentials.json`, `google-services-key.json`, `signing.properties`, `*.keystore`, `*.jks`, `*.p8`, `*.p12`.
- **P1 (`reset-password.tsx`):** Forced `signOut()` + session clear on Cancel/Back/Request New Link and gated fallback session check on `isPasswordRecovery`.
- **P1 (`_layout.tsx`, `auth-cleanup.ts`):** Stabilized `navigateSafely` via `isAppReadyRef` to stop startup double-run, reset `isOnboarded`/`recoveryUrl`/`useAICoachStore` on `SIGNED_OUT`, and gated `Sentry.init` against dummy DSNs.
- **P1 (`dashboard.store.ts`, `lib/supabase.ts`):** Awaited `fetchFromRemote()` before computing dashboard XP/level/avatar; `getCurrentUserId()` reads local session first for offline resilience.
- **P1 (`InterstitialAdManager.ts`, `profile/[id].tsx`, `social.store.ts`):** Added 15s safety fallback + `destroy()` `isShowing` reset so back-navigation never deadlocks; surfaced follow/friend failures via `Alert.alert`.
- **P1 (`aiCoach.store.ts`):** Added `isStreaming` state, guarded abort cleanup against clobbering newer requests, fixed flush timer race, tightened legacy lore regex, and set `stream: false` on `AICoachService` dev override.
- **P1 (`useMissionQueries.ts`, `usePushNotifications.ts`, `register-push-token/index.ts`):** Stripped mode-incompatible keys before initial DB update, invalidated `['missions']` after async reminder metadata updates, cancelled leftover `notificationId` on delete, gated push sync on active session + `isMounted`, and hardened `register-push-token`.
- **P2 (Android Kotlin modules):** Added `try/catch`, `isDestroyed` check, and `promiseLock` in `PlayInAppUpdatesModule.kt`; moved `TaskAlarmBootReceiver` off main thread with `goAsync()`; added `try/catch` to `TaskAlarmReceiver`, `TaskAlarmScheduler`, and `TaskAlarmSchedulerModule` plus inexact fallback when exact-alarm permission is revoked.

---

## 3. Automated Verification & Build Results
- **TypeScript (`npx tsc --noEmit`):** 0 errors
- **ESLint (`npx eslint --quiet .`):** 0 errors, 0 warnings
- **Test Suites (`npx tsx`):** **22 / 22** passed (`coachInputAndNotifications.test.ts` `4/4`, `ai_coach.test.ts` `9/9`, `notificationsScheduleAudit.test.ts` `6/6`, `tasksModuleVerification.test.ts` `4/4`, `phoneAlarmScheduler.test.ts`, `resolveTaskReminderDate.test.ts`, `admobIntegration.test.ts`, `inAppUpdates.test.ts`, `xp_progression_system.test.ts`, `functional_flows.test.ts`, `RankEngine.test.ts`, `achievementRewards.test.ts`, `currencyRewards.test.ts`, `dateKey.test.ts`, `moderation.test.ts`, `physicalPerformance.test.ts`, `progression_correctness.test.ts`, `rankDiamondRewards.test.ts`, `streakCalculation.test.ts`, `streakCalendar.test.ts`, `productionHardeningRemediation.test.ts`, `securityRemediation.test.ts`)
- **Android Kotlin & Release Lint (`:app:compileDebugKotlin :app:compileReleaseKotlin :app:lintVitalRelease`):** `BUILD SUCCESSFUL` in `4m 40s`
- **Production Signed AAB (`:app:bundleRelease`):** `BUILD SUCCESSFUL` in `5m 52s`
- **Final Version:** `1.0.17` (`versionCode: 18`)
- **AAB Paths:**
  - `apps/mobile/android/app/build/outputs/bundle/release/app-release.aab`
  - `apps/mobile/builds/REAL_LEVELING_FINAL_PRODUCTION_RELEASE.aab`
- **File Size:** `99,161,097` bytes
- **SHA-256 (matched):** `A3AF23E031EFCEF39D501E765830A6F9157E5F202C9F89394FD6E4D0CC556AD8`
- **Signing (`jarsigner -verify`):** `jar verified.` (`SHA256withRSA`, 2048-bit key)

---

## 4. Remaining Physical-Device Checks & Operational Notes
- Physical-device verification (`adb devices` was empty): test Light/Dark Coach send button + multiline + keyboard + retry, notification small/large lion icons in Light/Dark shades, alarm reboot recovery, Ranks interstitials, and Play In-App Updates on hardware.
- Operational reminder: deploy updated `supabase/functions/ai-coach` and `supabase/functions/register-push-token` to your remote Supabase project so the P0 server fix is live.
