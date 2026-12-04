# Sprint 2D Settings - Audit & Architecture

## 1. Existing Settings Architecture

### `user_settings`
- **Source of Truth:** Server (Supabase `public.user_settings` table, introduced in Sprint 3A).
- **Persistence:** Backend with updated_at trigger.
- **Fields:** `notification_channels` (JSONB), `privacy_level` (TEXT), `theme_preference` (TEXT).
- **RLS Security:** 
  - `SELECT`: `USING (auth.uid() = id)`
  - `INSERT`: `WITH CHECK (auth.uid() = id)`
  - `UPDATE`: `USING (auth.uid() = id)`
  - Only the authenticated user can read/write their own row.
- **Client implementation:** Currently partially mocked in `settings.store.ts`.

### `notification_preferences`
- **Source of Truth:** Server (Supabase `public.notification_preferences` table, introduced in Sprint 8.5).
- **Persistence:** Backend with updated_at trigger.
- **Fields:** `daily_briefing`, `streak_risk`, `daily_chest`, `boss_enraged`, `boss_ending`, `social_interactions`, `rival_updates`, `quiet_hours_start`, `quiet_hours_end`.
- **RLS Security:** 
  - `SELECT`: `USING (auth.uid() = user_id)`
  - `ALL`: `USING (auth.uid() = user_id)`
  - Safe and isolated per-user.
- **Client implementation:** None currently exists.

### Language/Localization
- **Source of Truth:** Local Device (AsyncStorage / Zustand).
- **Implementation Status:** No `i18n` or localization libraries are present in `package.json` or `src/`.
- **Requirement:** LANGUAGE CONTENT / LOCALIZATION REQUIRED. We will build the preference persistence, but the actual string translation requires future product work.

### Account Settings
- The Profile screen contains placeholder UI for "Logout" (implemented minimally in `settings.store.ts`) and "Account Deletion" (stubbed). 
- Modifying authentication/account deletion flows is explicitly deferred per the instructions.

## 2. Classification of Settings

| Setting | Location | Source of Truth | Persistence | Security |
| :--- | :--- | :--- | :--- | :--- |
| **Appearance / Theme** | Server & Local | `user_settings.theme_preference` | Supabase + TanStack Query cache | RLS protected |
| **Notification Toggles** | Server | `notification_preferences` columns | Supabase + TanStack Query cache | RLS protected |
| **Language** | Local | Zustand + `AsyncStorage` | `mmkvZustandStorage` | Device-local |
| **Account / Security** | Server | Supabase Auth API | Supabase | Auth APIs (Deferred) |

## 3. RLS Security Audit
- `user_settings` and `notification_preferences` both strictly enforce `auth.uid() = id/user_id` on all `SELECT`, `INSERT`, and `UPDATE` policies.
- Direct cross-user reads and writes are securely BLOCKED at the database layer.
- **Conclusion:** No new SQL migration is required to enforce security. The existing tables and RLS policies from Sprints 3A and 8.5 are completely secure and ready for production use.

## 4. Cross-Device & Offline Behavior
- **Appearance & Notifications:** Since these are server-backed, changing a setting on Device A will sync to the server. Device B will receive the new setting upon its next TanStack query fetch/invalidation. Optimistic updates will be used on the client for immediate UI feedback, rolling back if the Supabase mutation fails.
- **Language:** This is local-only. Changing the language on Device A will not change it on Device B. This is an intentional device-specific behavior.

## 5. Client Mutation Search
- Searched codebase for `user_settings` and `notification_preferences` direct mutations (`.insert`, `.update`, `.delete`).
- Found NO insecure direct mutations. Existing backend repositories correctly use secure Supabase patterns, and most are currently unimplemented on the frontend.
- `settings.store.ts` handles local memory state but does not persist securely. It will be replaced with TanStack Queries for server-backed state and a persisted Zustand store for local state.
