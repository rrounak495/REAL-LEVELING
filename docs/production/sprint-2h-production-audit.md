# Sprint 2H: Production Architecture & Security Audit

## 1. Complete Architecture Findings
The REAL LEVELING backend heavily utilizes a strict authoritative RPC pattern using `SECURITY DEFINER`. Direct table mutations for `user_progression`, `user_stats`, `user_inventory`, and `user_achievements` are correctly disabled via Row Level Security (RLS) `REVOKE` or restrictive `UPDATE` policies. All high-value operations (`grant_xp`, `record_daily_activity`, `equip_item`, `evaluate_achievements`) occur exclusively via backend plpgsql logic that inherently enforces `auth.uid()`.

## 2. Security Vulnerabilities
### P0 - Critical: Cross-User Cache Leakage (Zustand)
**Issue:** `apps/mobile/src/store/auth.store.ts` successfully calls `queryClient.clear()` on logout to wipe the TanStack Query cache. However, the app utilizes `zustand/middleware` (`persist`) heavily for local state across `progression.store.ts`, `mission.store.ts`, `task.store.ts`, `history.store.ts`, etc. These stores are persisted to MMKV but **are never cleared on logout**. 
**Threat:** If User A logs out and User B logs in on the same device, User B will inherit User A's persisted Zustand state.
**Proposed Mitigation:** Implement a global `resetAllStores()` function that iterates through all persisted Zustand slices and clears MMKV, or hook into the `signOut` action to broadcast a reset to all stores.

### P1 - High: Support Ticket Abuse
**Issue:** `support_tickets` and `support_messages` rely purely on RLS `INSERT` policies. There is zero rate-limiting or throttling enforced at the database level.
**Threat:** A malicious user could fire a `while(true)` loop generating 10,000 support tickets a minute, exhausting database storage and overwhelming support staff.
**Proposed Mitigation:** Create a database trigger on `support_tickets` that enforces a maximum of N open tickets per user concurrently, or a strict time-based limit (e.g., maximum 3 tickets per 24 hours).

### P2 - Medium: Missing Foreign Key Indexes
**Issue:** While major query paths (total XP, support tickets) are well-indexed, standard foreign keys handling massive user cardinality lack explicit indexes.
**Threat:** As the tables grow into the millions of rows, querying `user_inventory` or `user_achievements` by `user_id` might result in sequential scans if Supabase Postgres chooses poorly.
**Proposed Mitigation:** Create standard B-Tree indexes on `user_inventory(user_id)` and `user_achievements(user_id)`.

## 3. Existing Protections (Verified Secure)
- **XP Economy (Idempotency):** `grant_xp` is entirely secure. The client cannot spoof the XP amount; the server strictly derives `v_expected_xp` from the `p_source` configuration tables. The `rewards_history` table utilizes a unique constraint `ux_rewards_history_idempotency(user_id, source, source_id, occurrence_key)`, ensuring a single action never yields double XP.
- **Account Deletion:** The Edge Function (`delete-account/index.ts`) perfectly extracts `auth.getUser()` via the request header and utilizes the `service_role` key strictly on the server-side to execute `admin.deleteUser(uid)`. This guarantees a user can strictly delete only their own identity.
- **Service Role Secrets:** No `SUPABASE_SERVICE_ROLE_KEY` is exposed in `apps/mobile` or `apps/web`.
- **SQL Error Leaks:** All RPCs gracefully use `RAISE EXCEPTION 'Human readable error'` which translates cleanly to HTTP 400s via PostgREST. No table schemas are leaked.
- **Streaks:** Handled purely on the server. `record_daily_activity` executes an idempotent check against `last_activity_date`, protecting against concurrent daily logins.

## 4. Exact Files Affected (For Upcoming Fixes)
- **Requires Mobile Changes:** `apps/mobile/src/store/auth.store.ts` (and all other persisted Zustand stores).
- **Requires Supabase Migrations:** Yes, a new SQL migration will be required to add the Support Abuse trigger and the missing Foreign Key indexes.
- **Requires Web Changes:** No changes required for `apps/web`.

## 5. Offline & Network Failure Behavior
Because of the strict idempotency implemented in `grant_xp` (via `rewards_history`), offline retry queues or accidental duplicate clicks caused by slow networks are handled flawlessly. The first request succeeds, and subsequent retries hit the `unique_violation` constraint, returning gracefully without breaking the UI. No fake optimistic rewards need to be calculated.

## 6. Data Retention Review
- **Technical Behavior:** The database currently cascades `deleteUser` by setting `user_id` to NULL in support tables, effectively anonymizing the records. `legal_acceptances` drops the strict `fkey` and purposely orphans the `user_id` record for historical legal retention.
- **LEGAL REVIEW REQUIRED:** The deliberate preservation of the `user_id` inside `legal_acceptances` post-account destruction must be vetted by a privacy lawyer against GDPR/CCPA regulations.

---
**SPRINT 2H AUDIT COMPLETE.** No remote DB push or migration execution occurred during this phase.
