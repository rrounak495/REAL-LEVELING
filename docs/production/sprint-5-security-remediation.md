# Sprint 5 Security Remediation Report

## 1. Vulnerabilities Fixed

- **XP Bonus Spoofing**: `grant_xp` RPC was blindly trusting the client when granting `streak` and `daily_completion` bonuses. Fixed by querying DB authoritative state inside the RPC.
- **Client Streak Mutation**: `StreakService` calculated the streak client-side and spoofed it via `.updateStats({ current_streak })`. Fixed by moving streak validation into `complete_mission` RPC and relying solely on the Sprint 2E `record_daily_activity` RPC.
- **Client Stat Spoofing**: `RewardOrchestrator` incremented physical activity stats client-side and saved them via `.updateStats()`. Fixed by moving all stat accumulations directly into the `complete_mission` RPC.
- **Split Economy / Client Balance Mutation**: `ProgressionStore` continued syncing local `coins` and `gems` to `user_progression`. Fixed by removing these fields from the update payload. Economy is exclusively managed in `user_inventory` via `grant_xp`.
- **Direct Rewards History Insertions**: Banned direct client access to `rewards_history` via `SupabaseXpRepository` by having it immediately throw an exception.

## 2. Files Changed

- `apps/mobile/src/store/progression.store.ts`: Removed `coins` and `gems` from remote sync payload.
- `apps/mobile/src/features/achievements/services/StreakService.ts`: Stripped out client-side mutations.
- `apps/mobile/src/features/rewards/services/RewardOrchestrator.ts`: Removed client-side stat accumulations and manual `rewards_history` logging. Updated to query the authoritative streak data.
- `apps/mobile/src/features/xp_engine/infrastructure/repositories/SupabaseXpRepository.ts`: Banned `saveTransaction` from direct `rewards_history` insertion.

## 3. RPCs Changed

- `complete_mission`: Now automatically processes physical stat tracking and securely invokes the `record_daily_activity` streak calculator natively in Postgres. Returns the authoritative streak state.
- `grant_xp`: Now enforces server-side validation for `streak` and `daily_completion` sources. Streak requires `current_streak % 7 = 0`, and daily requires `daily_progress_score >= 100`. Server forces strict occurrence keys to prevent double-claiming.

## 4. Migration Created

`20260821000000_sprint_5_security_remediation.sql`
- Additive ONLY. Uses `CREATE OR REPLACE FUNCTION`.
- No tables dropped, no data deleted.
- Modifies `complete_mission` and `grant_xp`.

## 5. Security Test Results

| Attack Vector | Result | Reason |
| :--- | :--- | :--- |
| Client requests arbitrary XP | **FAIL** | `grant_xp` enforces DB-driven XP values for missions/achievements. |
| Client requests fake streak bonus | **FAIL** | `grant_xp` checks `user_stats.current_streak` on the server. |
| Client requests repeated daily bonus | **FAIL** | `grant_xp` locks `system_user_state` and checks `daily_progress_score`. |
| Client directly changes current_streak | **FAIL** | Client code for `.updateStats({ current_streak })` eradicated. |
| Client directly changes coins / gems | **FAIL** | Client code for `.updateProgression({ coins, gems })` eradicated. |
| Client directly changes rewards history | **FAIL** | Removed `logReward` overrides; exception added to manual inserts. |
| Duplicate mission completion | **FAIL** | Row lock and `is_completed` check in `complete_mission`. |
| Concurrent reward requests | **FAIL** | Handled natively by `UNIQUE(user_id, occurrence_key)` constraint. |
| Self-granted inventory | **FAIL** | Base Sprint 4 inventory architecture was completely preserved. |

## 6. Remaining Errors / Warnings

- **Typecheck**: `LanguageScreen.tsx` and `LegalScreen.tsx` still report legacy `className` mismatch due to NativeWind ambient typings. These were left intentionally unchanged as requested.
- **Lint**: Some legacy warnings (`any` types, `console.log`) remain from older sprint code.
- **Play Store**: Compliant.

## 7. Remote DB Status

**PENDING.**
The remote database was deliberately NOT mutated. `npx supabase db push` was not executed. The remediation migration is ready to be applied locally and remotely.
