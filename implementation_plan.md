# Sprint 6 Implementation Plan: Social & Competition

## Phase 1: Foundation & Existing Architecture Setup
- Use existing `sprint_7_social` for Feed, Reactions, and Friendships.
- Use existing `sprint_8_boss_battles` for World Bosses and Realtime battles.
- Use existing `sprint_1_progression_engine` (`get_user_global_rank`) for Ranks.
- Integrate existing `FeedRepository`, `SocialRepository`, and `BossRepository`.

## Phase 2: Feed & Social Screens
- Implement `FeedScreen` using `FeedRepository` and `feed_posts`.
- Display posts with pagination.
- Implement reactions UI and optimistic updates (with backend source of truth).
- Build the `SocialScreen` for viewing Followers, Following, and pending Friend Requests.

## Phase 3: Leaderboard & Ranking System
- Implement `LeaderboardScreen`.
- Connect to `user_progression` by sorting by `total_xp DESC`.
- Use the server-side RPC `get_user_global_rank` to highlight the current user's placement and Tier.

## Phase 4: Boss Battle Interface
- Build `BossListScreen` to fetch upcoming/active bosses.
- Build `BossBattleScreen` utilizing Supabase Realtime subscriptions to listen to HP updates on the `bosses` table.
- Use the secure `submit_boss_contribution` RPC to atomically submit damage.

## Phase 5: Polish & Play Store Compliance
- Add reporting and blocking logic for user-generated content (posts).
- Verify Play Store policies are adhered to.
- Final UI animations and responsiveness checks.

## Open Questions / Product Decisions
1. **Moderation**: Do we need a dedicated admin panel for flagging inappropriate posts/names, or is user blocking enough for MVP?
2. **Leaderboard Scope**: Should the leaderboard show Global ranks only, or do we want a "Friends Only" leaderboard toggle?
3. **Boss Assets**: Do we have artwork assets for the Bosses, or should we use placeholder colored rectangles / generic icons for now?
