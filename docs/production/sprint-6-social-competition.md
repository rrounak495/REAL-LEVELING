# Sprint 6 Social & Competition

## Overview
Sprint 6 implements the Social and Competition layers of the application while strictly adhering to the architectural foundations established in Sprints 1-5 and Sprint 7-8.

## Feed
- Backed by the `feed_posts` table.
- Read operations via `FeedRepository.getFeedPosts` have been hardened to exclude posts from users that the current user has blocked.
- Optimistic updates are handled in `useFeedStore`.

## Reactions
- Backed by the `post_reactions` table.
- Real-time aggregation triggers on the database ensure `likes_count` cannot be spoofed by the client.
- Client only submits their intended reaction enum (e.g., 'fire', 'power').

## Reports & Blocks (UGC Safety)
- A new migration `20260822000000_sprint_6_ugc_safety.sql` introduces `user_blocks` and `user_reports`.
- Blocking a user immediately hides their content from the Feed (enforced via `.not('user_id', 'in', blockedUsers)` in the repository).
- `user_reports` tracks flagged content and users for future admin/moderation review.

## Ranks & Leaderboard
- **Global Leaderboard**: Leverages the `user_progression` table, ordered by `total_xp DESC`.
- **Ranks**: Fetched dynamically using the secure `get_user_global_rank` RPC. The client does not calculate any ranks locally.
- **Friends Leaderboard**: Deferred. The Global Leaderboard serves as the MVP while we validate performance and UGC safety.

## Boss Battles & Realtime
- Utilizes the `submit_boss_contribution` RPC from Sprint 8.
- The RPC locks the specific Boss row to prevent race conditions during concurrent damage submissions.
- Boss HP and Participant lists are broadcast via Supabase Realtime channels. Feed and Social features rely on optimistic updates to conserve Realtime connection quotas.

## Security & RLS
- All UGC-related tables (`user_reports`, `user_blocks`, `feed_posts`, `post_reactions`) have strict RLS policies ensuring users can only insert or delete their own records.
- RPCs execute with `SECURITY DEFINER` and explicitly declare `SET search_path = public` to prevent search path hijacking.

## Play Store/UGC Requirements
- Reporting and Blocking mechanisms satisfy Google Play's baseline requirements for apps featuring User-Generated Content.
- No camera/gallery permissions were added, as the MVP supports text-only feed posts.

## Assets Required
- MVP requires no new assets. 
- Boss artwork and Rank badges are deferred or will utilize existing UI primitives (e.g., Lucide icons, typography).
