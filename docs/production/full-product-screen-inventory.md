# Full Product Screen Inventory

| Screen | Route | Feature | Backend | UI Status | Functional Status | Navigation | Action Required |
|--------|-------|---------|---------|-----------|-------------------|------------|-----------------|
| Welcome | `/(auth)/welcome` | Auth | Supabase Auth | GREEN | GREEN | GREEN | None |
| Login | `/(auth)/login` | Auth | Supabase Auth | GREEN | GREEN | GREEN | None |
| Register | `/(auth)/register` | Auth | Supabase Auth | GREEN | GREEN | GREEN | None |
| Forgot Password | `/(auth)/forgot-password` | Auth | Supabase Auth | GREEN | GREEN | GREEN | None |
| Onboarding (7 steps) | `/(onboarding)/*` | Profile Creation | Profile Repository | GREEN | GREEN | GREEN | None |
| Home | `/(tabs)/index` | Home / Dashboard | Dashboard Store | GREEN | YELLOW | YELLOW | Fix Header Avatar route, Mission Details callback |
| Tasks | `/(tabs)/tasks` | Missions | Mission Store/Queries | GREEN | YELLOW | YELLOW | Fix START button callback on MissionCard |
| Feed | `/(tabs)/feed` | Social Feed | Feed Repository | GREEN | YELLOW | YELLOW | Add Comment handler/modal |
| Ranks | `/(tabs)/ranks` | Leaderboard | Progression | GREEN | GREEN | GREEN | None |
| Profile | `/(tabs)/profile` | Profile / Settings | Profile Repository | GREEN | GREEN | GREEN | None |
| Boss Battles | `/(app)/boss/index` | Social | Boss Repository | GREEN | GREEN | GREEN | None |
| Guild Hub | `/(app)/guild/index` | Social | Guild Store | GREEN | YELLOW | YELLOW | "Create Guild" button is a dead placeholder |
| Journey Today | `/(app)/journey/today` | Gameplay | Journey Repository | GREEN | YELLOW | YELLOW | "View Journey Map" button is disabled |
| Progress | `/profile/progress` | Progression | Progression Engine | GREEN | GREEN | GREEN | None |
| Achievements | `/profile/achievements` | Achievements | Achievements Engine | GREEN | GREEN | GREEN | None |
| Inventory | `/profile/inventory` | Avatar Evolution | Progression & Avatar | GREEN | GREEN | GREEN | None |
| Appearance | `/profile/appearance` | Settings | Profile Settings | GREEN | YELLOW | GREEN | Expand Light Mode tokens |
| Language | `/profile/language` | Settings | Profile Settings | GREEN | YELLOW | GREEN | Expand translations (ES, FR, JP) |
| Notifications | `/profile/notifications` | Settings | Notifications DB | GREEN | YELLOW | GREEN | APNs/FCM Configuration |
| Privacy | `/profile/privacy` | Legal | `legal_documents` | GREEN | YELLOW | GREEN | Business Copy Approval |
| Terms | `/profile/terms` | Legal | `legal_documents` | GREEN | YELLOW | GREEN | Business Copy Approval |
| Support | `/profile/support` | Support | `support_tickets` | GREEN | YELLOW | GREEN | FAQ Copy Approval |
| Delete Account | `/profile/delete-account` | Settings | Edge Function | GREEN | GREEN | YELLOW | Fix routing bug: `/(auth)/welcome` |
| Shop | `/(app)/shop` | Economy | Shop Service | YELLOW | YELLOW | RED | Orphaned route. Deprecate or re-implement? |
| Equipment | `/(app)/equipment` | Inventory | Avatar Store | YELLOW | YELLOW | RED | Orphaned route. Deprecate? |
| Transformation | `/transformation/dashboard`| Tracking | Stats Repository | YELLOW | YELLOW | RED | Orphaned route. Wire up to Profile? |
| Memory Vault | `/(app)/memory-vault` | Collection | User Data | YELLOW | YELLOW | RED | Orphaned route. |
| Timeline | `/(app)/timeline` | Progression | Event Logs | YELLOW | YELLOW | RED | Orphaned route. |
| Trophy Room | `/(app)/trophy-room` | Achievements | Achievement Engine | YELLOW | YELLOW | RED | Orphaned route. |
| Planner | `/(app)/planner` | Gameplay | Daily Planner | YELLOW | YELLOW | YELLOW | Broken routing to `/journey` |
