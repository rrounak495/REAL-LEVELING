# REAL LEVELING — Task Module Regression Audit & White Brand Notification Icon Report

**Package:** `com.realleveling.app` (`1.0.16`, `versionCode: 17`)  
**Date:** 2026-11-26  

---

## 1. Root Cause of the Old Pink Notification Icon
1. **Pink-Violet Accent Tint (`#8B3CF7`) Applied Across All Notification Layers:**
   - `apps/mobile/android/app/src/main/res/values/colors.xml`: `<color name="notification_icon_color">#8B3CF7</color>`
   - `apps/mobile/src/services/notificationConfig.ts`: `DEFAULT_NOTIFICATION_COLOR = '#8B3CF7'` passed into `buildNotificationContent` (`color: DEFAULT_NOTIFICATION_COLOR`) and `ensureNotificationChannel` (`lightColor`)
   - `apps/mobile/app.json`: `expo.notification.color = "#8B3CF7"` and `expo-notifications` plugin `color = "#8B3CF7"`
   - `apps/mobile/android/app/src/main/java/com/realleveling/app/TaskAlarmReceiver.kt`: `.setColor(Color.parseColor("#8B3CF7"))` and `lightColor = Color.parseColor("#8B3CF7")`
2. **Small-Icon Bitmaps Regenerated Directly From Uploaded Logo:**
   - Replaced all notification icon bitmaps directly from the exact uploaded crowned lion logo (`media_1795716729264_f1a6654c.jpg`) using pure white `(255, 255, 255)` silhouette on transparent `(0, 0, 0, 0)` background (`non_white_rgb = 0` across all 8 generated files).
   - Launcher icons (`mipmap-*` and `icon.png`) were left untouched.

---

## 2. Exact New White Notification Drawable & Asset Paths
- `apps/mobile/android/app/src/main/res/drawable/notification_icon.png` (`96×96`)
- `apps/mobile/android/app/src/main/res/drawable-mdpi/notification_icon.png` (`24×24`)
- `apps/mobile/android/app/src/main/res/drawable-hdpi/notification_icon.png` (`36×36`)
- `apps/mobile/android/app/src/main/res/drawable-xhdpi/notification_icon.png` (`48×48`)
- `apps/mobile/android/app/src/main/res/drawable-xxhdpi/notification_icon.png` (`72×72`)
- `apps/mobile/android/app/src/main/res/drawable-xxxhdpi/notification_icon.png` (`96×96`)
- `apps/mobile/assets/notification-icon.png` (`96×96`) & `apps/mobile/assets/notification-icon-96.png` (`96×96`)

---

## 3. Notification Entry Points Audited & Updated
- `apps/mobile/android/app/src/main/res/values/colors.xml`: `notification_icon_color` `#8B3CF7` -> `#FFFFFF`.
- `apps/mobile/src/services/notificationConfig.ts`: `DEFAULT_NOTIFICATION_COLOR` `#8B3CF7` -> `#FFFFFF`.
- `apps/mobile/app.json`: `expo.notification.color` and `expo-notifications` plugin `color` `#8B3CF7` -> `#FFFFFF`, preserving `./assets/notification-icon.png`.
- `apps/mobile/android/app/src/main/java/com/realleveling/app/TaskAlarmReceiver.kt`: `.setSmallIcon(R.drawable.notification_icon)`, `.setColor(Color.WHITE)`, `lightColor = Color.WHITE`.
- `apps/mobile/android/app/src/main/AndroidManifest.xml`: `com.google.firebase.messaging.default_notification_icon` & `expo.modules.notifications.default_notification_icon` -> `@drawable/notification_icon`; `...default_notification_color` -> `@color/notification_icon_color` (`#FFFFFF`).
- Zero `#8B3CF7` or pink icon references remain in active notification code.

---

## 4. Tasks Module Audit Findings & Fixes
1. **Stale `expires_at` when changing repeat frequency in Edit Task (`useMissionQueries.ts`):** Synced `expires_at` when `updates.repeat` changes (`2099-12-31T23:59:59.999Z` for recurring, `+24h` for `'once'`).
2. **Edit-mode draft alarm cleanup on sheet cancel (`TaskBottomSheet.tsx`):** Dismissing `TaskBottomSheet` without saving after editing the Phone Alarm now restores the task's prior alarm or cancels an unsaved alarm cleanly.

---

## 5. Validation Results (After Final Edits)
- `npx tsc --noEmit --project tsconfig.json`: 0 errors.
- `npx eslint --quiet .`: 0 errors.
- Unit tests (`npx tsx`): `tasksModuleVerification.test.ts`, `notificationsScheduleAudit.test.ts`, `phoneAlarmScheduler.test.ts`, `resolveTaskReminderDate.test.ts`, `xp_progression_system.test.ts`, and `functional_flows.test.ts` all passed.
- Android Debug & Release resource linking + Kotlin/Java compilation: `BUILD SUCCESSFUL` in 2m 8s; `aapt2 dump resources` confirmed `color/notification_icon_color = #ffffffff` and `drawable/notification_icon` across all density buckets.
- No new Release APK built yet per instructions.

---

## 6. Physical-Device Tests Still Required
1. Visually confirm the crisp white crowned-lion status-bar/notification-shade icon on a physical Android phone in dark & light themes after building a fresh APK.
2. Verify Edit Task repeat transition, Edit-mode cancel alarm revert, exact-alarm Settings permission flow, and device reboot persistence on hardware.
