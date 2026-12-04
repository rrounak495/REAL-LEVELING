# Progression Architecture (Sprint 1)

## Philosophy
There is ONE authoritative progression system for the entire app. Profile, Home, Tasks, Ranks, and Progress screens all consume this unified state.

## Core Rules
1. **XP is Authoritative:** XP is the core metric. Level and Rank are strictly derived from XP.
2. **Database Idempotency:** Duplicate mission claims or rapid concurrent taps are blocked at the database level by unique `rewards_history` logs (`user_id`, `source`, `source_id`).
3. **No Direct Client Mutations:** `user_progression.total_xp` is strictly managed by PostgreSQL RPCs (`grant_xp`). The client cannot `UPDATE` this table directly.

## The `grant_xp` RPC
This RPC is the sole entry point for earning XP.
- **Validates** the user and the reward source.
- **Enforces Idempotency** by inserting a log into `rewards_history`. If it fails (unique constraint), the RPC returns an already-processed state without adding XP.
- **Updates XP** safely and atomically.

## Level Derivation (PostgreSQL Trigger)
A `BEFORE UPDATE OR INSERT` trigger on `user_progression` automatically calculates:
- `current_level` = `FLOOR((total_xp / 100) ^ (2/3))` (Derived from existing formula: `XP = 100 * level^1.5`)
- `current_rank` = derived from `current_level` threshold arrays.
This ensures the DB schema remains consistent for client consumption without trusting client-provided level values.

## Client Sync & Realtime
- The client orchestrator calls `grantXpViaRpc(amount, source, sourceId)`.
- On success, the backend returns the canonical new XP, Level, and Rank.
- Zustand (`progression.store.ts`) immediately ingests these values.
- All screens listening to Zustand are updated perfectly in sync.
