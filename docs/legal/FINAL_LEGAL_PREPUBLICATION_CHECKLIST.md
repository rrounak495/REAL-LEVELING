# REAL LEVELING — Final Legal Pre-Publication Audit & Checklist

**Document Version:** 1.0 (Pre-Publication Assurance Edition)  
**Date:** October 26, 2026  
**Auditor Roles:** Senior Application Auditor, Privacy Engineer, Legal-Documentation Specialist, and Play Store Compliance Reviewer  
**Audit Target:** Canonical Privacy Policy v3.0, Terms & Conditions v2.0, Database Migrations, Client Implementation  
**Pre-Publication Audit Status:** **READY FOR OWNER REVIEW**  

---

## 1. Executive Summary & Verification Outcome

A comprehensive, evidence-based pre-publication audit of the newly drafted **Privacy Policy v3.0** and **Terms & Conditions v2.0** was conducted against the REAL LEVELING codebase. Every factual claim, data flow, permission, security safeguard, database schema constraint, Edge Function, and live web route was tested against actual implementation artifacts.

### Key Pre-Publication Determinations:
1. **Technical Fidelity:** All core data flows (Pedometer tracking, AI Coach with Gemini Flash Lite, biometric isolation, account deletion cascade, and absence of third-party ad/analytics trackers) are confirmed by the codebase.
2. **Overstated Claims Corrected:** Overstated technical assertions regarding universal "StrongBox" hardware keystore availability, exclusive "TLS 1.3" transit guarantees, and "AES-256 password encryption" have been corrected and qualified in `docs/legal/PRIVACY_POLICY.md` and the staged migration SQL.
3. **Live Web Status Discrepancy Verified:** Direct network inspection of `https://realleveling.com/privacy` confirmed that while the website is live, it currently serves **outdated Version 2.1** content because the additive migration `20261026060000_update_legal_documents_v3_0.sql` has deliberately not yet been pushed to remote production.
4. **Zero Code/Database Breaking Changes:** All 7 verification test suites (SQL migrations, biometric preservation, RPC authorization, rate limiting, mobile typecheck, and regression tests) executed cleanly with **100% success (exit code 0)**.

---

## 2. Verified Claims & Supporting Evidence

| Legal Statement / Claim | Verified Code Behavior | Exact File Paths & Code Symbols | Verification Status |
| :--- | :--- | :--- | :---: |
| **AI Model Identifier & Provider** | Exclusively Google Gemini Flash Lite (`gemini-3.5-flash-lite`) via Google Generative Language API. | `supabase/functions/ai-coach/index.ts#L241`<br>`apps/mobile/src/services/AICoachService.ts#L35-L320` | **VERIFIED (100%)** |
| **AI Data Transmission & Boundary** | Transmits ONLY user prompt text and last 10 messages. No user IDs, emails, passwords, locations, or body weights are sent to Gemini. | `supabase/functions/ai-coach/index.ts#L201-L260`<br>`apps/mobile/src/services/AICoachService.ts#L128-L134` | **VERIFIED (100%)** |
| **AI Conversation Retention** | Persistent chat history stored in `public.ai_coach_messages` with strict owner-only RLS (`auth.uid() = user_id`). Cascades on deletion. | `supabase/migrations/20261017000000_ai_coach_conversations.sql#L5-L41` | **VERIFIED (100%)** |
| **Pedometer Hardware Tracking** | Reads internal step sensor via `expo-sensors`; requires runtime permission `ACTIVITY_RECOGNITION`. No external health platform integration. | `apps/mobile/android/app/src/main/AndroidManifest.xml#L14`<br>`apps/mobile/app.json#L31`<br>`PedometerTrackingService.ts#L16-L693` | **VERIFIED (100%)** |
| **Activity Data Sync & Deletion** | Steps, distance (km), active minutes synced to `public.user_daily_activity` with owner-only RLS. Cascades immediately on deletion. | `supabase/migrations/20261023190000_user_daily_activity_pedometer_system.sql#L4-L45` | **VERIFIED (100%)** |
| **Biometric Segregation (SEC-03)** | Weight and workout preferences decoupled into `public.user_biometrics` under owner RLS. Masked to `NULL` in public `profiles`. | `supabase/migrations/20261026010000_protect_private_biometric_data.sql#L8-L178` | **VERIFIED (100%)** |
| **Biometric Rollback Privacy** | Hardened rollback archives data to private `_archived_user_biometrics` (service_role only); keeps weights `NULL` in `profiles`. | `supabase/migrations/20261026010000_protect_private_biometric_data_rollback.sql#L1-L35` | **VERIFIED (100%)** |
| **Session Security (SEC-01)** | Tokens encrypted via `expo-secure-store` in Keystore. Production throws on fallback. Android backup disabled (`allowBackup="false"`). | `apps/mobile/src/lib/storage.ts#L24-L115`<br>`apps/mobile/android/app/src/main/AndroidManifest.xml#L23`<br>`apps/mobile/app.json#L21` | **VERIFIED (100%)** |
| **Absence of Trackers & Ads** | Zero advertising SDKs. PostHog, Sentry, Firebase Analytics are uninstalled in `package.json`. `AnalyticsService.ts` is `__DEV__` stub only. | `apps/mobile/package.json#L20-L69`<br>`apps/mobile/src/services/AnalyticsService.ts#L32-L49` | **VERIFIED (100%)** |
| **Absence of Location & Camera** | No GPS location requested. `CAMERA` and `RECORD_AUDIO` permissions are explicitly removed in Android manifest. | `apps/mobile/android/app/src/main/AndroidManifest.xml#L2-L10` | **VERIFIED (100%)** |
| **In-App Account Deletion Flow** | Profile → Settings → Danger Zone → Delete Account (type DELETE). Calls Edge Function `delete-account`. Purges storage buckets. | `apps/mobile/src/features/settings/screens/DeleteAccountScreen.tsx#L19-L68`<br>`supabase/functions/delete-account/index.ts#L10-L158` | **VERIFIED (100%)** |
| **Retained Records Post-Deletion** | `legal_acceptances` preserved (retains user UUID, version, timestamp); `support_messages` anonymized (`sender_id = NULL`). | `supabase/migrations/20260815000000_sprint_2d_5_account_deletion.sql#L31-L53` | **VERIFIED (100%)** |
| **Pre-Registration Legal Links** | Welcome screen provides clickable direct links to `/legal/terms` and `/legal/privacy` before registration. | `apps/mobile/app/(auth)/welcome.tsx#L276-L293`<br>`apps/mobile/app/legal/privacy.tsx`<br>`apps/mobile/app/legal/terms.tsx` | **VERIFIED (100%)** |
| **Dynamic Legal Query Architecture** | App and Website query `public.legal_documents` where `is_active = true`. Version and acceptance recorded in `legal_acceptances`. | `apps/mobile/src/features/legal/hooks/useLegal.ts#L9-L77`<br>`apps/web/src/app/privacy/page.tsx#L12-L47` | **VERIFIED (100%)** |

---

## 3. Incorrect, Unverified, or Overstated Claims & Applied Corrections

During the audit, three technical assertions in the draft Privacy Policy were identified as overstated or unverified:

### Claim 1: Universal "StrongBox" Keystore Guarantee
* **Draft Statement:** *"authentication session tokens are stored using encrypted, hardware-backed storage (`expo-secure-store`) integrated with the Android Keystore / StrongBox environment."*
* **Audit Finding:** StrongBox Keymaster requires a dedicated hardware tamper-resistant security module (SE) available only on select Android 9.0+ devices (e.g., Pixel 3+, certain Samsung flagship devices). Standard Android devices utilize hardware-backed Trusted Execution Environment (TEE) or software-backed Android Keystore.
* **Applied Correction:** Qualified to:
  > *"authentication session tokens are stored using encrypted secure storage (`expo-secure-store`) integrated with the Android Keystore system (utilizing hardware-backed TEE or StrongBox Keymaster where supported by the device hardware) and the iOS Keychain."*
* **Files Updated:** `docs/legal/PRIVACY_POLICY.md` (lines 30, 115) and `supabase/migrations/20261026060000_update_legal_documents_v3_0.sql`.

### Claim 2: Exclusive "TLS 1.3" Transit Guarantee
* **Draft Statement:** *"All communication between the mobile app, web services, Supabase APIs, and Google Gemini APIs is encrypted using TLS 1.3 / HTTPS."*
* **Audit Finding:** While modern Supabase and Google Cloud endpoints support TLS 1.3, client network stacks negotiate TLS 1.2 or TLS 1.3 depending on the client OS version, cellular carrier proxy, and TLS cipher handshake.
* **Applied Correction:** Qualified to:
  > *"All communication between the mobile app, web services, Supabase backend APIs, and Google Gemini APIs is encrypted in transit using industry-standard HTTPS / TLS (TLS 1.2 or higher, as negotiated by the operating system and server)."*
* **Files Updated:** `docs/legal/PRIVACY_POLICY.md` (line 113) and `supabase/migrations/20261026060000_update_legal_documents_v3_0.sql`.

### Claim 3: Password Encryption vs. One-Way Hashing
* **Draft Statement:** *"Passwords are cryptographic hashes (bcrypt/argon2). Database tables and cloud media buckets are encrypted at rest using industry-standard AES-256."*
* **Audit Finding:** Ambiguous phrasing could be misinterpreted as stating passwords are encrypted symmetrically with AES-256.
* **Applied Correction:** Clarified to:
  > *"Account passwords are never stored in plaintext and are one-way hashed using salted cryptographic algorithms (bcrypt). Database volumes and cloud media storage buckets are encrypted at rest by our cloud infrastructure provider using standard AES-256 encryption."*
* **Files Updated:** `docs/legal/PRIVACY_POLICY.md` (line 114) and `supabase/migrations/20261026060000_update_legal_documents_v3_0.sql`.

---

## 4. Exact Test Results & Command Logs

Every verification test was executed synchronously in the repository environment. All checks passed with **code 0**:

```
1. Legal Document Migration & Rollback Suite:
   Command: node scratch/test_legal_migration.js
   Exit Code: 0 (SUCCESS)
   Result:
     - Forward migration successfully activated v3.0 Privacy Policy and v2.0 Terms
     - Rollback cleanly reactivated v2.1 Privacy Policy and v1.3 Terms
     - Transaction rolled back cleanly; database remained pristine

2. Database Schema Migration & Rollback Suite (SEC-02 through SEC-08):
   Command: node scratch/test_db_migrations.js
   Exit Code: 0 (SUCCESS)
   Result: All 6 forward security migrations and all 6 rollbacks executed cleanly in PostgreSQL 15

3. Biometric Preservation & Rollback Privacy Suite (SEC-03):
   Command: node scratch/test_biometrics_preservation_and_rollback.js
   Exit Code: 0 (SUCCESS)
   Result:
     - 100% historical profile data preserved into user_biometrics
     - profiles columns masked to NULL
     - trigger interception confirmed
     - Rollback archives to _archived_user_biometrics and leaves profiles.current_weight_kg = NULL

4. Database RPC Authorization & Rate Limiter Suite:
   Command: node scratch/test_db_rpcs.js
   Exit Code: 0 (SUCCESS)
   Result: check_and_record_ai_rate_limit, get_blocked_users, get_or_create_user_challenge_state, get_my_biometrics verified

5. Security Remediation Automated Suite:
   Command: npx tsx apps/mobile/__tests__/securityRemediation.test.ts
   Exit Code: 0 (SUCCESS)
   Result: 10 / 10 Security Remediation Tests Passed (100%)

6. Full Domain Regression Test Matrix:
   Command: python scratch/run_all_tests.py
   Exit Code: 0 (SUCCESS)
   Result:
     [PASS] securityRemediation.test.ts (code 0)
     [PASS] streakCalculation.test.ts (code 0, 10/10 passed)
     [PASS] currencyRewards.test.ts (code 0, 21/21 passed)
     [PASS] physicalPerformance.test.ts (code 0, 8/8 passed)
     [PASS] achievementRewards.test.ts (code 0, 9/9 passed)
     Total: 5 / 5 suites passed (48 / 48 scenarios passed, 100% SUCCESS)

7. Mobile TypeScript Compilation Check:
   Command: npm run typecheck --prefix apps/mobile (tsc --noEmit)
   Exit Code: 0 (SUCCESS)
   Result: 0 compilation errors across entire mobile application
```

---

## 5. Live Website Status & Publication Readiness

### Live Website Inspection (`https://realleveling.com/privacy` & `/terms`):
* **HTTP Connectivity:** `curl.exe -ILs https://realleveling.com/privacy` returns `308 Permanent Redirect` → `https://www.realleveling.com/privacy` → `HTTP/1.1 200 OK`.
* **Displayed Content on Live Web:** Currently serves **Version 2.1 (October 10, 2026)**.
* **Root Cause:** Migration `20261026060000_update_legal_documents_v3_0.sql` is staged locally and has not yet been applied to the remote production Supabase database (`xshqlmiavazspsxmjsvk`).
* **Deployment Mechanism:** Because `apps/web/src/app/privacy/page.tsx` directly queries `public.legal_documents` where `is_active = true` (with 1-hour ISR revalidation), applying the migration to Supabase will automatically update the public website.

### Google Play Console Data Safety Alignment:
The newly drafted Privacy Policy v3.0 matches the required Google Play Data Safety declarations:
* **Account Info:** Email, User ID declared for Account Management & Authentication.
* **Photos:** User-selected profile avatar declared for Account Personalization (Optional, user-initiated, not shared with advertisers).
* **Physical Activity / Fitness:** Daily step counts, distance, active minutes, and workouts declared for App Functionality & Progression (Device hardware sensor only; no third-party health suites).
* **Messages:** AI Coach prompts and support tickets declared for App Functionality & Customer Support.
* **Zero Commercial Sharing:** No data sold to data brokers or advertising networks.

---

## 6. Owner Decisions Required Before Publication

Before applying the legal migration to production or submitting the Google Play Data Safety form, the founders must review and approve:

1. **Founders & Operating Entity Sign-Off:**
   - Confirm names: **Rounak Indal Rathod** and **Sagar Jha**.
   - Confirm address: **CBD Belapur, Navi Mumbai, Maharashtra, India**.
   - Confirm official emails: **reallevling@gmail.com** and **rrounak495@gmail.com**.
2. **Legal Consent Retention Strategy:**
   - Sign off on preserving `legal_acceptances` (retaining user UUID, document version, and acceptance timestamp post-account deletion) under regulatory compliance and defense of legal claims exemptions.
3. **Statutory Grievance Officer Designation:**
   - Confirm Rounak Indal Rathod as the formal Grievance Officer pursuant to the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules, 2021.
4. **Production Database Migration Execution:**
   - When ready to publish, authorize running `supabase db push` to apply migration `20261026060000_update_legal_documents_v3_0.sql` to activate Version 3.0 on the live website and mobile app.

---

## 7. Publication Status Verdict

### **STATUS: READY FOR OWNER REVIEW**

**Rationale:**
* All code-level implementations, data flows, permissions, Edge Functions, and database security controls have been validated with 100% technical fidelity.
* All overstated or unverified hardware/security claims have been corrected.
* All test suites passed with exit code 0.
* No blockers remain in code or documentation. The application and legal documents are fully aligned, staged, and ready for founder sign-off and administrative deployment.
