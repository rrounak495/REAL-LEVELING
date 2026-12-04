# SPRINT 5 — CORE GAMEPLAY SYSTEM AUDIT

## 1. MISSIONS & TASKS
- **Missions**: The `user_missions` table exists (Sprint 4B). It supports `mission_type` ('daily', 'weekly'), `xp_reward`, `coin_reward`, `is_completed`, etc.
- **Personal Tasks**: There is no dedicated `personal_tasks` table. To avoid duplicating architecture, we will expand `user_missions.mission_type` to include `'personal'`. This ensures personal tasks natively hook into the existing XP/reward/completion engine.

## 2. DAILY JOURNEY
- **Journey**: `user_journeys` and `user_journey_days` exist (Sprint 9). 
- **Structure**: `user_journey_days` contains `day_number`, `mission_ids`, `objective`, and `status`. We will map the active `day_number` to the user's local timezone to display the Daily Journey on the Home screen.

## 3. PROOF SYSTEM
- **Status**: Completely missing.
- **Action**: Create a `mission_proofs` table to link `user_id`, `mission_id`, `proof_type` (e.g., 'photo', 'text'), and `proof_url`. This will be secured by RLS matching `auth.uid() = user_id` to prevent spoofing.

## 4. XP / REWARDS / STREAK
- **XP**: The `grant_xp` RPC and `RewardOrchestrator` are fully authoritative. We will continue using `ProgressionService.grantXp` which safely delegates to the `grant_xp` RPC with idempotency checks (via `occurrenceKey`).
- **Streak**: Sprint 2E Streak engine is authoritative. It operates on `record_daily_activity()`. Mission completion will seamlessly trigger this without duplicating streak calculation.

## 5. DAILY PROGRESS & ADAPTIVE DIFFICULTY
- **Daily Progress**: `system_user_state` (Sprint 8.5) contains `daily_progress_score` and the `add_daily_progress` RPC. This is atomic and secure. We will call this RPC upon mission completion to update the daily progress bar.
- **Adaptive Difficulty**: The system uses `Beginner/Intermediate/Experienced`. If a formula is missing, we will use the player's `currentLevel` mapped against static threshold constants (Level < 10 = Beginner, etc.) to safely generate difficulty rather than inventing a complex hidden algorithm.

## 6. COMPLETION FLOW & SECURITY
- **Flow**: Mission -> Complete (Attach Proof) -> Backend RPC validates -> `grant_xp` -> `add_daily_progress` -> Streak recorded.
- **Security**: The client has zero authority over `total_xp` or `coins`. `RewardOrchestrator` merely triggers secure RPCs which handle the actual increments and uniqueness guarantees.

## RESOLUTION
No architectural conflicts found. Existing progression, streak, and system states are robust and modular enough to anchor Sprint 5 safely.
