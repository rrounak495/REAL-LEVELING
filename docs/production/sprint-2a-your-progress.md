# Sprint 2A: Your Progress Production Implementation

## 1. Architectural Audit

### Existing Backend Infrastructure
- **XP Ledger**: `rewards_history` currently captures `reward_type`, `source`, `source_id`, `xp`, `created_at`, and `occurrence_key`. This is the immutable source of truth.
- **Progression State**: `user_progression` tracks `total_xp` and `current_level`.
- **Level Config**: `progression_levels` outlines XP requirements per level.
- **Chapter/Journey State**: `user_journeys` and `user_journey_days` track journey progress. `current_day` and `duration_days` are tracked accurately.

### Missing/Gaps Identified
1. **Performance**: `rewards_history` lacks a composite index on `(user_id, created_at DESC)` which is critical for pagination.
2. **Pagination API**: `RewardsHistoryRepository` currently only supports a simple `limit` fetch.
3. **Timezone Accuracy**: There is no dedicated RPC for "Today's XP". This can be handled accurately via Supabase Client query using the device's localized `startOfDay` and `endOfDay` UTC ISO strings.

## 2. Implementation Plan

### Step 1: Database Migration
We will create exactly one new migration strictly for performance indexing.
- **File**: `20260812000000_sprint_2a_progress_indexes.sql`
- **Content**: `CREATE INDEX IF NOT EXISTS idx_rewards_history_user_time ON public.rewards_history(user_id, created_at DESC);`

### Step 2: Data Access Layer (Repositories)
Update `RewardsHistoryRepository.ts`:
- Add `getHistoryPaginated(userId: string, page: number, limit: number)`
- Add `getTodayProgress(userId: string, startIso: string, endIso: string)` (fetches sum of XP and counts tasks/missions earned).

### Step 3: Client State (TanStack Query)
- We will NOT migrate XP to Zustand. Zustand's `history.store.ts` will remain strictly for client offline/temporary history if needed, but the *Progress Screen* will strictly use `react-query`.
- Create `useProgressQueries.ts` holding hooks:
  - `useRewardsHistoryQuery` (Infinite query for pagination)
  - `useTodayProgressQuery`
  - `useChapterProgressQuery`

### Step 4: UI Implementation
- Create `src/features/profile/screens/ProgressScreen.tsx`.
- Connect to authoritative sources mapping raw DB strings to user-friendly UI strings (e.g., `daily_mission` -> "Daily Progress").
- Handle Loading, Empty, and Error states cleanly.
- Create route `app/(app)/profile/progress.tsx`.
- Hook up the `ProfileScreen` "Your Progress" button to route correctly.

## 3. Security & Consistency Strategy
- **Immutability**: `rewards_history` explicitly omits UPDATE and DELETE policies. Users cannot alter XP.
- **RLS**: The queries will run under `auth.uid() = user_id`, securely enforced by Supabase.
- **Timezones**: Handled via JS `Date` localized bounds passed to Supabase `.gte()` and `.lte()` filters.

## 4. Testing Plan
- Execute local end-to-end data test: complete task -> check history -> verify Home/Profile consistency.
- Verify pagination ordering (newest first).
- Verify typecheck and ESLint.
