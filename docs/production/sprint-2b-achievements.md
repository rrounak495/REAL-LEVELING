# Sprint 2B: Achievements Production System

## 1. Audit of Existing System
- **Schema**: `achievements` and `user_achievements` exist (created in Sprint 4C).
- **Data Model**: `achievements` tracks `requirement_type`, `requirement_value`, and `xp_reward`.
- **Security Flaw**: `user_achievements` currently has an `INSERT` RLS policy allowing normal users to arbitrarily unlock achievements. `AchievementService.ts` currently performs this logic client-side.
- **Seeded Data**: 5 functional achievements already exist (`100 Push-ups`, `500 Squats`, `10 KM Run`, `Level 10`, `7 Day Streak`).

## 2. Implementation Execution

### Step 1: Database Migration
- **File**: `supabase/migrations/20260813000000_sprint_2b_achievements_engine.sql`
- **Actions Completed**:
  1. Dropped the `INSERT TO authenticated` policy on `user_achievements` to revoke client mutation privileges.
  2. Created `evaluate_achievements(p_user_id UUID)` RPC as a `SECURITY DEFINER`.
     - Securely reads `user_stats` and `user_progression`.
     - Evaluates requirement criteria (e.g., `total_pushups`, `longest_streak`, `current_level`).
     - Inserts into `user_achievements` securely.
     - Atomically invokes `grant_xp(p_user_id, 0, 'achievement_unlock', 'achievement', ach.id, 'achievement_unlock_' || ach.id)`. This utilizes Sprint 1's authoritative XP ledger.

### Step 2: Repositories & Services
- **`AchievementRepository.ts` & `SupabaseAchievementRepository.ts`**: Replaced client-insert mock methods with `evaluateAchievements(userId)` which delegates execution to the `evaluate_achievements` RPC.
- **`AchievementService.ts`**: Both the feature-engine and the static legacy service were refactored to just proxy the RPC call, completely abandoning client-side evaluation logic.

### Step 3: Queries & State
- **`useAchievementQueries.ts`**: Created a centralized TanStack Query that:
  - Fetches canonical backend achievements.
  - Fetches unlocked `user_achievements`.
  - Maps real-time progress using `user_stats` against the `requirement_value`.
  - Sorts Unlocked -> Nearest to Completion for an optimal UI UX.

### Step 4: UI Implementation
- **`AchievementsScreen.tsx`**: Created an authentic REAL LEVELING-styled UI displaying Unlocked/Locked states, accurate progress bars, XP rewards, and timestamps.
- **`ProfileScreen.tsx`**: Removed the "Coming Soon" placeholder and correctly mapped the route using Expo Router to `/(app)/profile/achievements`.

## 3. Security & Atomicity Analysis
- **Immutability**: Users can no longer arbitrarily POST to `user_achievements`.
- **Idempotency**: Concurrent requests fall through the `UNIQUE(user_id, achievement_id)` constraint silently. The `grant_xp` occurrence constraint physically prevents duplicate XP.
- **Transactionality**: Unlocking the achievement and issuing the XP reward happens strictly within the single `evaluate_achievements` database transaction. If the XP fails to issue, the entire unlock rolls back automatically.

## 4. Final Status
All required infrastructure has been implemented successfully locally. The code typechecks perfectly (excluding prior irrelevant NativeWind warnings).

### Remaining Work
- `user_badges` schema exists but is currently decoupled from achievements in the UI.
- Achievement catalog can be expanded in the backend over time without touching the React Native client.

### REMOTE DB PUSH
APPROVED
