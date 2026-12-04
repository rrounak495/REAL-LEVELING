# REAL LEVELING Progression Audit (Sprint 0)

## 1. Existing Tables
- **Identity:** `profiles`, `user_settings`
- **Skills:** `skill_categories`, `skills`, `user_skills`
- **Progression Core:** `user_progression` (holds `total_xp`, `current_level`, `current_rank`, `coins`, `gems`), `user_stats` (holds `total_xp_earned`, `longest_streak`, etc.)
- **Goals/Tasks:** `user_missions`, `user_journeys`, `user_journey_days`
- **Gamification:** `badges`, `achievements`, `user_achievements`, `user_badges`, `rewards_history`
- **System:** `system_user_state`, `system_moments_queue`, `personal_records`, `rivals`, `notification_preferences`

## 2. Existing XP Flow
Currently fully client-driven:
1. `RewardOrchestrator.processMissionClaim` calls `ProgressionService.grantXp`.
2. Local Zustand store (`useProgressionStore`) calculates new `total_xp`.
3. Client sends an `UPDATE` directly to `user_progression` with the new XP value.
4. Client `INSERT`s a log into `rewards_history`.

## 3. Existing Level Flow
Currently client-driven:
1. Client calculates level via `getXpRequiredForNextLevel` (math: `100 * level^1.5`).
2. If `total_xp` surpasses the threshold, client increments `currentLevel` locally.
3. Client updates the `current_level` column in `user_progression` on Supabase.

## 4. Existing Profile Flow
Profile reads `user_progression` and `profiles` to render data. It relies on the client-synced `current_level` and `total_xp`.

## 5. Existing Task / Mission Completion Flow
A boolean flip (`is_completed` = true) triggers `processMissionClaim`. It does not have idempotency guards at the database level against multiple taps or network retries (a user could tap repeatedly and send multiple XP grants).

## 6. Existing Chapter Flow
`user_journeys` and `user_journey_days` hold day-by-day story paths. Currently isolated from XP (missions completed during a journey grant XP, but the journey itself doesn't deeply tie into a centralized authoritative DB-level XP engine).

## 7. Existing RLS
- `user_progression`: `UPDATE USING (auth.uid() = id)`
- `rewards_history`: `INSERT WITH CHECK (auth.uid() = user_id)`
**Risk:** Users have "God Mode" over their progression. They can manually write any XP value or level they want.

## 8. Existing RPC/Functions
There are some RPCs for daily progress (`add_daily_progress`, `claim_daily_chest`) which ARE atomic and safe. However, there is NO RPC for granting XP or leveling up.

## 9. Existing Realtime
Not extensively set up for `user_progression` or `rewards_history` — the client relies on refetching or optimistic updates.

## 10. Problems Found
- **Client Authority:** Client has full control over `total_xp` and `current_level`.
- **Lack of Idempotency:** Duplicate mission claims or network retries can grant double XP.
- **Duplicate State:** `current_level` is stored in DB when it is purely a function of `total_xp`. `total_xp` is stored in `user_progression` while `total_xp_earned` is in `user_stats`.
- **Race Conditions:** Multiple concurrent actions (e.g. completing a mission + achieving a daily streak) calculate XP locally and may overwrite each other if the `UPDATE`s interleave poorly.

## 11. Duplicate Logic Found
- XP is stored in two places (`user_progression.total_xp` and `user_stats.total_xp_earned`).

## 12. What should be reused
- The schema tables (`user_progression`, `rewards_history`, `user_stats`) are structurally fine, just need constraints/RPCs.
- The formula for leveling up: `100 * (level ^ 1.5)`.
- The rank thresholds logic.

## 13. What should be refactored
- Remove `current_level` and `current_rank` from `user_progression` as writable columns. They should be computed via a View or a strict Trigger.
- Remove client's ability to directly `UPDATE` `user_progression.total_xp`.
- `RewardOrchestrator` should simply call a Supabase RPC to claim a reward, and let the DB return the updated XP/Level state.

## 14. What must be migrated
- We must build a `grant_xp` RPC that is strictly idempotent (using an idempotency key or checking `rewards_history` for `source_id`).
- We must secure `user_progression` so the client can only `SELECT` it, not `UPDATE` it.

## 15. Risks
- Existing users might have progression data that needs to be recalculated if we drop `current_level`.
- Migrating from client-side XP math to Postgres math requires ensuring the formulas match exactly.

## 16. Recommended implementation order
1. **Database Tier:** Create the `grant_xp` RPC, add idempotency checks, secure RLS. Create a database view or trigger to handle Level derivation.
2. **Repository Tier:** Update `ProgressionRepository` to call the RPC instead of raw updates.
3. **Client State Tier:** Update `XPEngine` and `ProgressionService` to rely on the server's response for truth, keeping optimistic UI but reverting on failure.
4. **UI Tier:** Ensure Profile, Home, and Ranks all read from the same Zustand store which is powered by this unified backend.
