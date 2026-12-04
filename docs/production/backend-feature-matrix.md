# Backend Feature Matrix

| Feature | Tables | RPC | RLS | Repository | Service | UI | Status |
|---------|--------|-----|-----|------------|---------|----|--------|
| Profile | `users`, `user_avatars`, `user_stats` | `update_profile` | GREEN | `ProfileRepository` | `UserService` | GREEN | COMPLETE |
| Missions / Tasks | `user_missions` | `complete_mission` | GREEN | `MissionRepository` | `MissionService` | YELLOW | UI "START" dead |
| Progression (XP/Levels) | `user_progression` | `grant_xp` | GREEN | `ProgressionRepository` | `ProgressionEngine` | GREEN | COMPLETE |
| Social Feed | `feed_posts`, `feed_reactions` | N/A | GREEN | `SocialRepository` | `FeedService` | YELLOW | Comment UI dead |
| Leaderboard | `user_progression` (Views) | `get_leaderboard` | GREEN | `ProgressionRepository` | `LeaderboardService` | GREEN | COMPLETE |
| Boss Battles | `bosses`, `boss_participants` | `submit_boss_contribution` | GREEN | `BossRepository` | `BossStore` | GREEN | COMPLETE |
| Achievements | `achievements`, `user_achievements` | `unlock_achievement` | GREEN | `AchievementRepository` | `AchievementEngine` | GREEN | COMPLETE |
| Notifications | `notifications` | `update_post_comments_count` | GREEN | `SocialRepository` | `useNotifications` | YELLOW | APNs missing |
| Support | `support_tickets`, `support_messages` | `create_support_ticket` | GREEN | `SupportRepository` | `useSupport` | GREEN | Business Copy |
| Legal | `legal_documents`, `legal_acceptances` | N/A | GREEN | `LegalRepository` | `useLegal` | GREEN | Business Copy |
| Shop | `inventory_items` | N/A | YELLOW | `InventoryRepository` | `ShopService` | RED | Orphaned |
| Guilds | `guilds`, `guild_members` | N/A | YELLOW | N/A | `GuildStore` | RED | Unfinished Backend |
