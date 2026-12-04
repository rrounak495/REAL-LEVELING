# REAL LEVELING — Rank-Based Diamond Reward System Engineering Report

**Project:** REAL LEVELING (`xshqlmiavazspsxmjsvk`)  
**Migration:** `20261125160000_rank_based_diamond_reward_system.sql`  
**Rollback Script (Not Executed):** `20261125160000_rank_based_diamond_reward_system_rollback.sql`  
**Date:** 2026-11-25  

---

## 1. Executive Summary & Root Cause

### Root Cause
1. **Diamond logic intentionally disabled in prior Coin fix:** Migration `20261022230000_correct_rank_coin_rewards.sql` rewrote `award_level_and_rank_currencies` and `claim_rank_reward` to award Coins (`+5`/level, `+10`/rank) and hardcoded `diamonds_awarded = 0` (`"Coins only; Diamonds untouched"`). It also inserted `OR idempotency_key = 'rank_diamonds_' || ...` into Coin idempotency checks.
2. **R1 Starter (Level 1) omitted at onboarding & signup:** `handle_new_user()` and `complete_onboarding()` initialized `user_progression` at Level 1 with `diamonds = 0`, and `award_level_and_rank_currencies()` iterated from `p_old_level + 1`, skipping `R1` (min Level 1) on signup and leaving all **37 existing users with `diamonds = 0`**.
3. **Static UI without Diamond reward visibility or status:** `InventoryRankBatchesSection.tsx` rendered static hardcoded `Batch 1..8` cards with no Diamond reward badge (`5 Diamonds`) and no backend `Locked / Unlocked / Reward Claimed` state.
4. **Stale permissive RLS policies:** `user_progression` and `rewards_history` retained legacy permissive `INSERT`/`UPDATE` policies that needed explicit hardening alongside column-level mutation guards.

### Business Rules Enforced (Exact Parity Across DB, API, & UI)
| Rank | Name | Required Level | Diamond Reward | Cumulative Diamonds |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | Starter | Level 1–5 | 5 Diamonds | 5 |
| **R2** | Builder | Level 6–15 | 5 Diamonds | 10 |
| **R3** | Grinder | Level 16–30 | 5 Diamonds | 15 |
| **R4** | Achiever | Level 31–50 | 5 Diamonds | 20 |
| **R5** | Advanced | Level 51–75 | 5 Diamonds | 25 |
| **R6** | Elite | Level 76–105 | 5 Diamonds | 30 |
| **R7** | Master | Level 106–150 | 5 Diamonds | 35 |
| **R8** | Legend | Level 151+ | 5 Diamonds | **40 (Max Cap)** |

Existing Coin rewards (`+5 Coins` per level up, `+10 Coins` per rank threshold) remain intact without regression.

---

## 2. Database, Backend, & Frontend Changes

### PostgreSQL Schema, Constraints, Triggers & Policies
- `public.currency_ledger`:
  - Added partial unique index `uq_currency_ledger_user_rank_milestone_diamond` on `(user_id, source_id) WHERE currency_type = 'DIAMONDS' AND source = 'rank_milestone'`.
  - Added CHECK constraint `chk_currency_ledger_rank_milestone_diamond` enforcing `amount = 5` and `source_id IN ('R1','R2','R3','R4','R5','R6','R7','R8')` for `currency_type = 'DIAMONDS' AND source = 'rank_milestone'`.
- `public.user_progression`, `public.currency_ledger`, `public.rewards_history`:
  - Revoked `INSERT, UPDATE, DELETE` from `PUBLIC, authenticated, anon` (client `SELECT` only).
  - Locked write RLS policies (`ALTER POLICY ... (false)`).
  - Installed `trg_protect_user_progression_columns` (`protect_user_progression_columns()`) blocking non-trusted direct writes to `diamonds`, `coins`, `gems`, `level`, and `total_xp` unless `app.trusted_progression_rpc = '1'` is set inside trusted `SECURITY DEFINER` transactions.

### PostgreSQL Functions & RPCs Updated/Created
- `public.get_rank_milestone_definitions()` (`IMMUTABLE`): Single source of truth mapping `R1..R8`, titles, min/max levels, and `diamond_reward = 5`.
- `public.sync_user_rank_diamond_rewards(p_user_id UUID, p_is_backfill BOOLEAN)`: Internal `SECURITY DEFINER` function (revoked from `PUBLIC, authenticated, anon`) granting all uncredited rank milestone Diamonds where `level >= min_level` atomically via `ON CONFLICT DO NOTHING` + `user_progression.diamonds = diamonds + ...`.
- `public.award_level_and_rank_currencies(p_user_id UUID, p_old_level INTEGER, p_new_level INTEGER)`: Preserves Level/Rank Coins and calls `sync_user_rank_diamond_rewards` for crossed ranks (including multi-rank jumps). Revoked from `PUBLIC, authenticated, anon`.
- `public.claim_rank_reward(p_user_id UUID, p_rank_code TEXT)`: Authenticated client RPC (`auth.uid() = p_user_id`) for idempotent single-rank claim; returns `already_claimed: true` with `0` extra Diamonds if already awarded.
- `public.get_rank_milestone_rewards(p_user_id UUID)`: Read-only authenticated RPC (`auth.uid() = p_user_id`) returning `locked | unlocked | claimed` status, `diamond_reward: 5`, `total_rank_diamonds_earned`, `max_rank_diamonds: 40`, and `claimed_at`/`transaction_id`. Never mutates wallet or ledger.
- `public.handle_new_user()`, `public.complete_onboarding()` (9-arg), `public.grant_xp()`: Updated so new Level 1 signups and XP/level progression atomically sync R1–R8 Diamonds.
- `public.reconcile_rank_diamond_rewards(p_dry_run BOOLEAN DEFAULT true)` & `public.backfill_currency_rewards()`: `service_role`-only reconciliation/backfill functions (revoked from `PUBLIC, authenticated, anon`).

### Migrations Created & Applied
- Applied: `supabase/migrations/20261125160000_rank_based_diamond_reward_system.sql` — applied cleanly to remote project `xshqlmiavazspsxmjsvk` and recorded in `supabase_migrations.schema_migrations` (`version = '20261125160000'`, `name = 'rank_based_diamond_reward_system'`).
- Rollback prepared (not executed): `supabase/migrations/20261125160000_rank_based_diamond_reward_system_rollback.sql` — uses safe relative subtraction of `rank_milestone` ledger grants rather than zeroing balances.

### Mobile App Files Updated/Created
- `apps/mobile/src/db/repositories/supabase/ProgressionRepository.ts`: Added `RankMilestoneRewardStatus`, `RankMilestoneRewardItem`, `RankMilestoneRewardsSummary`, and `getRankMilestoneRewards(userId)`.
- `apps/mobile/src/features/inventory/constants/batchDefinitions.ts`: Added `diamondReward: 5` to `BatchDefinition` and `RANK_BATCHES` (`R1..R8`).
- `apps/mobile/src/hooks/useInventoryRewards.ts`: Added read-only `rankMilestonesQuery`, realtime `currency_ledger` invalidation listener, and explicit `claimRankMilestoneMutation` (never mutates balances on Inventory screen mount).
- `apps/mobile/src/features/inventory/components/InventoryRankBatchesSection.tsx`: Displays `💎 5 Diamonds` per rank (`R1..R8`), backend-synced status pills (`Locked`, `Unlocked`, `Reward Claimed`), and header summary `earned / 40`.
- `apps/mobile/src/screens/InventoryScreen.tsx`: Wired `rankMilestones`, `totalRankDiamondsEarned`, `maxRankDiamonds`, `isLoadingRankMilestones`, `claimingRankCode`, and `claimRankMilestone`.
- `apps/mobile/src/features/progression/components/RankUpModal.tsx`: Updated default `diamondsAwarded` prop from `10` to `5`.
- `apps/mobile/src/features/rewards/services/RewardOrchestrator.ts`: Queues `'rank_up'` popup with `diamonds_awarded` and keeps `useProgressionStore.diamonds` synced.
- `apps/mobile/__tests__/rankDiamondRewards.test.ts`: Added comprehensive automated verification test suite.

---

## 3. Existing User Audit & Production Backfill Results

Executed against live Supabase project `xshqlmiavazspsxmjsvk` via `public.reconcile_rank_diamond_rewards`:

| Metric | Dry-Run (`true`) | Execution 1 (`false`) | Execution 2 (`false`, Idempotency Check) |
| :--- | :---: | :---: | :---: |
| Users Audited | 37 | 37 | 37 |
| Users Credited | 37 (would credit) | 37 | **0** |
| Rewards Already Present | 0 | 0 | **44** |
| Missing Rewards Credited | 44 | 44 | **0** |
| Diamonds Before | 0 | 0 | 220 |
| Diamonds Credited | 220 | **220** | **0** |
| Diamonds After | — | **220** | **220** |

### Live Production Ledger & Wallet Reconciliation Cross-Check
- `user_count`: `37`
- `total_rank_diamond_txs`: `44`
- `total_wallet_diamonds`: `220`
- `total_ledger_diamonds`: `220`
- `duplicate_rank_diamond_rows`: `0`
- Rank breakdown across live users:
  - **R3 (Level 18, Rounak):** 1 user × 15 Diamonds = **15 Diamonds** (`coins = 120`, `gems = 40` untouched)
  - **R2 (Levels 9–12):** 5 users × 10 Diamonds = **50 Diamonds**
  - **R1 (Levels 1–5):** 31 users × 5 Diamonds = **155 Diamonds**
  - **Total:** `15 + 50 + 155 = 220 Diamonds`

Existing XP, levels, Coins, Gems, streaks, and inventory items were preserved untouched for all 37 users.

---

## 4. Security, Idempotency & Duplicate Prevention Verification

- **Database Duplicate Prevention:** Enforced at schema level by `uq_currency_ledger_user_rank_milestone_diamond` (`(user_id, source_id) WHERE currency_type = 'DIAMONDS' AND source = 'rank_milestone'`), `chk_currency_ledger_rank_milestone_diamond`, idempotency keys (`rank_diamond_<user_id>_<rank_code>`), and `ON CONFLICT DO NOTHING`.
- **Double-Run Verification:** Second run of `reconcile_rank_diamond_rewards(false)` credited `0` Diamonds across all 37 users; `duplicate_rank_diamond_rows = 0`.
- **Direct Client Write Blocking:** Direct client `INSERT/UPDATE/DELETE` revoked from `authenticated`/`anon` on `user_progression`, `currency_ledger`, and `rewards_history`, locked in RLS, and guarded by `trg_protect_user_progression_columns`.
- **RPC Privilege & Cross-User Isolation:**
  - Verified live SQL call as `authenticated` user (`7a72e915-d30d-4745-819d-56933a3da8d7`): `get_rank_milestone_rewards` returned `current_level: 18`, `current_diamonds: 15`, `total_rank_diamonds_earned: 15`, `max_rank_diamonds: 40`, `R1..R3 = "claimed"`, `R4..R8 = "locked"`.
  - Verified live SQL cross-user call as mismatched `authenticated` user (`00000000-0000-0000-0000-000000000001`): rejected (`CROSS_USER_REJECTED`).
- **Supabase Security Advisor Check:** Post-migration advisor output confirmed **0** `function_search_path_mutable`, **0** `anon_security_definer_function_executable`, and **0** `auth_rls_initplan` findings.

---

## 5. Verification Results & Scope

1. **Live PostgreSQL Integration & Boundary Tests (Rolled back cleanly via `SQLSTATE 'P9999'`):**
   - Verified 15 transactional scenarios + 14 level boundaries (`5, 6, 15, 16, 30, 31, 50, 51, 75, 76, 105, 106, 150, 151`), duplicate claim rejection, multi-rank jumps, spend-then-reconcile, and client column-tampering rejection.
2. **All 18 Automated TypeScript Test Suites (`apps/mobile/__tests__/*.test.ts`):**
   - `npx tsx` executed across all **18** test suites — **ALL 18 TEST SUITES PASSED (exit code 0)**.
   - Newly added `rankDiamondRewards.test.ts`: **18 boundary levels + 13 security/economy suites passed** (re-verified after final formatting edit).
   - Existing `currencyRewards.test.ts` (21 Coin scenarios), `RankEngine.test.ts`, `xp_progression_system.test.ts` (15 suites), `securityRemediation.test.ts`, `productionHardeningRemediation.test.ts`, `progression_correctness.test.ts`, `achievementRewards.test.ts` all passed with 0 regressions.
3. **Static Analysis (After Final Edit):**
   - `npx tsc --noEmit --project tsconfig.json`: **0 errors** (exit code 0).
   - `npx eslint --quiet .` (with `ESLINT_USE_FLAT_CONFIG=false`): **0 errors** (exit code 0). (ESLint reported 1 `no-console` warning at `__tests__/rankDiamondRewards.test.ts:671` for the final summary log line.)
4. **Honest Scope Note:**
   - Physical-device / emulator UI visual rendering and manual tap testing inside a rebuilt APK/AAB for `InventoryRankBatchesSection` was **not** executed in this backend/CLI session. All wallet/ledger/RPC behaviors were verified live against the remote Supabase PostgreSQL database, and React Native components were verified via TypeScript, ESLint, and automated unit suites.

---

## 6. Remaining Production Notes & Recommendations

1. **Ship Updated Mobile App Binary:** Existing Play Store / APK users already have their corrected backend Diamond balances (`220` total Diamonds across 37 users) in Supabase right now, and future level-ups grant Diamonds server-side automatically. Build and ship a new release APK/AAB so users see the new `💎 5 Diamonds` amounts, `earned / 40` header pill, and `Locked / Unlocked / Reward Claimed` badges in the Inventory screen.
2. **Legacy `complete_onboarding` Overload:** Two `complete_onboarding` overloads remain in Supabase (`authenticated_security_definer_function_executable` WARN). We updated the active 9-argument signature; after verifying no older app build calls the legacy overload, it can optionally be retired in a future cleanup migration.
3. **Auth Leaked Password Protection:** Supabase Advisor continues to note `auth_leaked_password_protection` is disabled at the project Auth settings level (pre-existing config, unrelated to rank rewards).
