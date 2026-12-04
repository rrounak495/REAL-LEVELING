# Sprint 6 Social & Competition Audit

## 1. Existing Architecture & Reusable Systems
- **Feed**: Fully modeled in `20260714000000_sprint_7_social.sql` with `feed_posts` table. Backed by `FeedRepository.ts` and `feed.store.ts`.
- **Reactions**: `post_reactions` table exists with enum types (`fire`, `power`, etc.). Supported by DB triggers to safely increment `likes_count`.
- **Social (Follows & Friends)**: `follows` and `friendships` tables are already configured with robust RLS policies and tracked in `SocialRepository.ts`.
- **Rank**: Handled securely via `20260810000000_sprint_1_progression_engine.sql` via the `get_user_global_rank` RPC.
- **Boss Battles**: Comprehensive secure architecture exists in `20260714120000_sprint_8_boss_battles.sql`, including atomic HP deduction and idempotency protections via `submit_boss_contribution`. Backed by `BossRepository.ts` and `BossBattleService.ts`.
- **Leaderboard**: Native to `user_progression` (ordering by `total_xp`). Just needs frontend implementation.

## 2. Missing Systems
- Frontend UI screens for `FeedScreen`, `LeaderboardScreen`, `SocialScreen`, and `BossBattleScreen`.
- Missing moderation/reporting tables to comply with Play Store UGC policies (e.g., `reported_posts`, `blocked_users`).

## 3. Database Tables & Security Risks
- All existing core actions (granting XP, assigning titles, modifying economy) are already hardened using Server-Authoritative RPCs.
- `submit_boss_contribution` RPC already uses atomic Row-Level Locking (`FOR UPDATE`) to prevent HP race conditions.
- **Security Risk**: If users can post custom text/images to `feed_posts`, we MUST have moderation features (Flag/Block) to comply with Google Play rules regarding UGC (User Generated Content).

## 4. Realtime Usage
- Currently enabled for `bosses` and `boss_participants` via `ALTER PUBLICATION supabase_realtime ADD TABLE public.bosses;`
- Feed and Reactions do *not* have realtime enabled. They should likely rely on optimistic UI updates instead of realtime channels to save connections and bandwidth.

## 5. Performance
- Indexes already exist for `bosses(status)`, `bosses(start_time, end_time)`, and `boss_participants(boss_id, total_damage DESC)` ensuring scalable leaderboards.
- The `feed_posts` table may need an index on `created_at DESC` to ensure paginated feed fetching remains fast.

## 6. Play Store Implications
Sprint 6 introduces public profiles and user-generated content (Feed Posts, Comments). 
**Mandatory requirements before shipping:**
- Ability for users to report inappropriate posts/comments.
- Ability for users to block other users (so they no longer see their content).
- EULA terms referencing UGC moderation.

## 7. Required Assets
- Are there 2D/3D boss graphics available? If not, we will need to use generic placeholders or request them before proceeding.
- Trophies / Rank Badge Icons.

## 8. Unresolved Product Decisions
- Do we support photo uploads for the Feed right away, or text-only for MVP? (The SQL schema includes `image_url` but requires handling Storage uploads on the client).
- Leaderboard scoping: Global vs Friends-only tabs?
