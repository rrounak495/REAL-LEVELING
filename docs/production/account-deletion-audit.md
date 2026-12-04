# Account Deletion Audit

## Architecture Overview
The REAL LEVELING architecture relies heavily on Supabase `auth.users` for identity. The mobile app invokes a secure, server-side Edge Function (`delete-account`) that derives the user identity exclusively from the `req.auth.uid()`, preventing cross-user deletion. The Edge Function uses the Service Role Key to invoke `admin.deleteUser(uid)`.

## Deletion Data Classification

### A. DELETE (Cascaded)
The following tables are structurally linked to `auth.users(id)` via `ON DELETE CASCADE`. When the user is deleted, their associated records are immediately and permanently destroyed by Postgres.
- `profiles`
- `user_progression`
- `user_stats`
- `rewards_history`
- `user_achievements`
- `user_inventory`
- `user_journeys`
- `user_skills`
- `user_settings`
- `notification_preferences`

### B. RETAIN + ANONYMIZE
The following tables are linked via `ON DELETE SET NULL`. This ensures the operational history of the platform remains intact for business continuity, but the personally identifying `user_id` is wiped.
- `support_tickets` (Anonymized via `user_id` = NULL)
- `support_messages` (Anonymized via `sender_id` = NULL)
*Note: Any PII embedded within the `subject` or `message` text strings must be sanitized by future administrative/legal-review sweeps. Automatic text redaction is not performed at the database level.*

### C. RETAIN
The following tables had their strictly enforced foreign key (`REFERENCES auth.users`) completely dropped so they can survive user deletion while maintaining the historical `user_id` reference.
- `legal_acceptances` (Retains `user_id`, `document_version`, `accepted_at` for legal defense claims).

### D. LEGAL REVIEW REQUIRED
- The specific legal retention period for `legal_acceptances` (e.g. 7 years) and the specific PII text-redaction policy for `support_tickets` content remain pending formal legal policy drafting.

## Mobile Client Cleanup
Upon successful return from the `delete-account` Edge Function, the client performs a hard reset:
1. `supabase.auth.signOut()`
2. TanStack `queryClient.clear()`
3. MMKV `storage.clearAll()`
4. Zustand store resets
5. Forced navigation to `/(auth)` router path.
