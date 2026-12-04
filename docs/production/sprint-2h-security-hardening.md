# Sprint 2H: Security Hardening Architecture

## Overview
This document summarizes the exact security hardening implementations applied during Sprint 2H to resolve the P0, P1, and P2 vulnerabilities found in the production audit.

## 1. P0: Cache Isolation (Zustand/MMKV)
**Problem:** Persisted Zustand stores (`progression`, `mission`, `task`, `history`) survived across logouts due to MMKV caching, leading to cross-user data leakage on shared devices.
**Solution:**
- Created `clearUserZustandStores()` in `lib/storage.ts`.
- Integrated directly into `auth.store.ts` -> `signOut()`.
- Iterates over all `AsyncStorage` keys matching `state-*`.
- Purges all state keys **except** `state-real-leveling-settings`, preserving device-wide preferences like language and theme.

## 2. P1: Support Ticket Rate Limiting
**Problem:** The `support_tickets` table relied on a basic RLS `INSERT` policy, allowing unbounded creation and posing a massive spam/DDoS vector.
**Solution:**
- Created migration `20260818000000_sprint_2h_security_hardening.sql`.
- Revoked all client `INSERT` policies on `support_tickets`.
- Created a `SECURITY DEFINER` RPC `create_support_ticket(p_subject, p_category, p_message, p_priority)`.
- Applied `pg_advisory_xact_lock` for atomic concurrency protection.
- Enforced a hard limit of **5 new tickets per user per rolling 24 hours**.
- Automatically forces `status = 'open'`, preventing client spoofing.
- Updated frontend `useSupport.ts` to route creation through `supabase.rpc`.

## 3. P2: Missing Foreign Key Indexes
**Problem:** Massive cardinality tables lacked standard B-Tree indexing on `user_id`.
**Solution:**
- Added `CREATE INDEX idx_user_inventory_user_id ON public.user_inventory(user_id)`.
- Added `CREATE INDEX idx_user_achievements_user_id ON public.user_achievements(user_id)`.

## 4. Remaining Risks
- The frontend `useSupport.ts` correctly handles the rate limit string. If backend error strings change, the frontend error mapping must be updated.
- `legal_acceptances` retains orphaned user IDs intentionally for legal audits upon account deletion. This behavior remains subject to legal review against CCPA/GDPR.
