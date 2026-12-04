# Sprint 9: Full Product Audit

## 1. Critical Backend Crashes & Security
- **Fatal Error on Mission Completion (`grant_xp`)**: The RPC `grant_xp` crashes because it queries `user_progression` with `user_id` instead of `id` and tries to update `coins` on `user_inventory` (which doesn't exist).
- **Double XP / Coins Vulnerability**: `MissionCompletionService` executes a client-side `grantXp` immediately after the `complete_mission` RPC finishes. Idempotency fails because the keys differ (`mission_id` vs `date`), granting rewards twice.
- **Exploitable Item Duplication**: `grant_inventory_item` allows any client to grant themselves any item without verification.
- **Client Boss Damage Spoofing**: `submit_boss_contribution` directly trusts the client's damage amount instead of calculating it server-side. The UI even exposes a `TextInput` + `STRIKE` button to enter arbitrary damage.
- **Forced Friendships**: RLS on `friendships` allows the sender to accept their own friend request without the recipient's consent.
- **RLS Blocks Personal Missions**: The update policy for `user_missions` was dropped, making personal mission updates fail with an RLS error.
- **Missing Auth Trigger**: No trigger on `auth.users` to initialize user state on signup, leading to orphaned users if the client drops during onboarding.
- **Client-Authoritative Unlocks**: Avatar evolution item grants are orchestrated directly by the client (`user_avatar_unlocks.insert`).

## 2. Profile & Avatar
- **Profile UI Hardcoding**: 
  - Public profile screen (`profile/[id].tsx`) is 100% mocked data (hardcoded "ShadowMonarch", Level 45).
  - Home screen header hardcodes 'HUNTER'.
  - Settings gear button and Avatar edit pencil button on Profile are completely dead (no onPress).
- **Avatar Assets**: `AvatarPreview.tsx` has a note: `Missing actual transparent PNG assets for equipment. Using placeholder labels.` The male/female Level 1-100 base artwork exists, but equipment cosmetics do not.
- **Leaderboard Broken**: The `user_progression` SELECT policy (`auth.uid() = id`) prevents users from seeing others' XP/level. Global leaderboard returns only the logged-in user. `ProgressionRepository` queries `current_rank` which was dropped, causing SQL errors.
- **Leaderboard Tabs Dead**: Country, State, City, Weekly, Monthly are completely non-functional. Friends tab is a mock slice. The podium crashes on empty results.

## 3. RPG Systems (XP, Inventory, Shop, Achievements)
- **XP Progression Inconsistencies**: There are 5 conflicting XP/Level scaling formulas across the database (`grant_xp`, `progression_levels`) and TypeScript (`LevelEngine`, `HunterProgressionService`, `progression.store.ts`).
- **Progress Bar Math Bug**: Progress bars calculate `totalXp / nextLevelXp` instead of `(totalXp - currentLevelMin) / (nextLevelMin - currentLevelMin)`, breaking the visual gauge.
- **Inventory/Shop Split**: The shop reads from `avatar_unlocks` but purchase logic expects items in `inventory_items`, which is completely empty. Shop purchases fail with "Item not found".
- **Snake_case Casing Bug**: Shop items fail to render coin/gem prices because UI expects `coinPrice` but DB returns `coin_price`.
- **Achievements Drop Rewards**: The `evaluate_achievements` RPC ignores `gem_reward` and never inserts badges into `user_badges`.
- **Achievements Client Sync**: `RewardOrchestrator` performs optimistic state mutation that gets wiped when `fetchFromRemote` is called because the DB doesn't actually grant the coins due to the `grant_xp` crash.

## 4. Missions & Gameplay Flow
- **Infinite Mission Accumulation**: `generate_daily_missions` creates new UUID missions daily, but `getActiveMissions` fetches all `is_completed = false` without filtering expired ones, causing quests to accumulate infinitely over days.
- **Broken Daily Reset Logic**: `DailyLifecycleService` searches for string prefixes `foundation_` to reset missions, but the system now uses random UUIDs.
- **Mock Repositories Active**: `RepositoryProvider.ts` is injecting `LocalMissionRepository` and `LocalProfileRepository` instead of the Supabase implementations.
- **Boss Battles Bosses Unseeded**: No bosses exist in the DB. Daily Anti-Cheat is hardcoded to 0 in UI.

## 5. Settings, Support & Legal
- **Logout**: The Logout button in `LogoutButton.tsx` is completely dead (missing `onPress`).
- **Delete Account**: Secure deletion works, but the "Data Export" button is a fake `Alert.alert`.
- **Notifications**: Push tokens are NEVER registered on auth/startup. No foreground handler or deep linking is implemented. The notifications screen uses a hardcoded `'mock-user-id'`.
- **Help & Support**: FAQ hook `useFAQs()` exists but is unused; the UI renders a hardcoded "No FAQs available" box.
- **Terms & Privacy**: Legal screens show "[CONTENT REQUIREMENT: Legal Approval Pending]" and are disconnected from the backend `useLegal` architecture.

## 6. Social (Feed, Guilds)
- **Feed**:
  - Hardcodes "Hunter" for all other users because it doesn't join the `profiles` table.
  - Comment button is completely dead.
  - Image rendering/upload is disabled.
  - Like state is ephemeral component state that resets on mount, allowing users to spam likes.
- **Guilds**: Guild and Chat screens are completely mocked UI with no backend.

## 7. Assets Missing
- Bronze, Gold, Platinum Rank Badges.
- Transparent PNGs for Equipment Cosmetics (Helmet, Armor, Weapon, etc.).
- Legal texts (Terms, Privacy Policy, FAQ content).
