# Play Store Readiness Checklist

This document tracks the technical and legal requirements for submitting REAL LEVELING to the Google Play Store.

## Status Key
- **GREEN**: Technically implemented and ready.
- **YELLOW**: Requires legal/business decision or manual console configuration.
- **RED**: Technical blocker.

## 1. App Content & Identity
- **[GREEN] App Name:** REAL LEVELING
- **[GREEN] Package Name:** com.real_leveling.mobile
- **[YELLOW] Store Listing Assets:** Icons, screenshots, feature graphic. (Requires design team).
- **[YELLOW] Content Rating:** IARC questionnaire must be completed in Play Console.

## 2. Privacy & Legal (Sprint 2G)
- **[GREEN] Privacy Policy Screen:** Implemented dynamically via Supabase `legal_documents`.
- **[GREEN] Terms & Conditions Screen:** Implemented dynamically via Supabase `legal_documents`.
- **[GREEN] Support Contact Information:** Centralized (WhatsApp, Email) and functional.
- **[YELLOW] Privacy Policy URL:** Must be hosted on a public web server and linked in Play Console.
- **[YELLOW] Legal Text Approval:** The actual text inside the DB must be reviewed by a lawyer (**LEGAL REVIEW REQUIRED**).

## 3. Data Safety & Account Deletion
- **[GREEN] Data Safety Inventory:** Accurately mapped to the codebase (no analytics, no ads, strict RPG data).
- **[GREEN] In-App Account Deletion:** Secure flow implemented (`delete-account.tsx` and Supabase Edge Function).
- **[YELLOW] Web Account Deletion:** **PLAY STORE ACTION REQUIRED.** Google Play requires an external HTTPS URL where users can request account deletion without installing the app.

## 4. Technical Requirements
- **[GREEN] Minimum API Level:** Expo SDK 50+ natively targets Android 13/14 (API 33/34).
- **[GREEN] App Bundle:** `.aab` builds correctly via EAS Build.
- **[GREEN] Permissions:** Only requests necessary push notification permissions. No unnecessary hardware access.
- **[GREEN] Theming:** Dark/Light/System theme cleanly supported without breaking UI.

## 5. Security
- **[GREEN] RLS:** Row Level Security enforced on all user-facing tables.
- **[GREEN] Supabase Keys:** Anon key is exposed (safe), Service Role key is strictly isolated to Edge Functions/Backend.
- **[GREEN] Secure Storage:** MMKV used for high-performance device-level caching. Auth tokens managed by Supabase standard secure storage.
