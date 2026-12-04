# SPRINT 4 — RPG & CHARACTER SYSTEM IMPLEMENTATION REPORT

## STATUS MATRIX

### GREEN 🟢
- **Inventory Engine**: Hooked up properly to `useInventoryQueries.ts`. Items are automatically matched and formatted for UI rendering based on the exact DB categories.
- **Avatar Evolution**: Direct level mapping to the canonical `AvatarAssets` (Levels 1, 10, 25, 50, 75, 100). The legacy `avatar_unlocks` system was cleanly ignored as instructed.
- **Shop Architecture**: Completely re-secured via a new `purchase_shop_item` RPC that executes atomic transactions. Deducts `coins` and `gems` from `user_progression`, verifies balances, verifies requirements, inserts into `user_inventory`, and audits via `purchase_history`.
- **Titles**: Merged directly into the `inventory_items` structure as category `'Title'`. Achievements have been extended with a `title_item_id` column so that Title items are instantly granted and inserted into inventory alongside standard XP rewards upon unlocking.
- **Equipment Safety**: Extended `equip_item` and `unequip_item` RPCs to support all visual slots (`helmet_id`, `weapon_id`, `title_id`, etc.), protecting against client-side spoofing.
- **Profile Integration**: `HeroCard` was completely rebuilt to dynamically reflect the user's `currentLevel` mapped avatar asset, as well as render realtime `coins` and `gems` balances.
- **Economy Security**: Hardened. The `UPDATE (coins, gems)` privileges have been completely REVOKED from the `authenticated` client. The `grantCurrency` workaround in `ProgressionService.ts` was deleted. `grant_xp` now authoritatively dispenses currency alongside XP per reward type (achievements, streaks, dailies).

### YELLOW 🟡
- **Lint & Type Safety**: `npm run typecheck` fails due to NativeWind ambient declarations missing inside `react-native` types (`View`, `Text` missing `className`), exactly as they did in Sprint 3. Additionally, a handful of legacy stores use `any`. All Sprint 4 introduced lint errors were fixed.
- **Expo Build**: Web build failed locally due to a hoisted missing `expo/config-plugins` missing dependency inside `expo-font`, inherited exactly from Sprint 3.
- **Product Assets**: While the 1-100 PDF mappings are honored in `avatar.store.ts`, the actual assets for shop items/titles need their `image_path` populated safely once final artwork is available.

### RED 🔴
- None.

## SECURITY FINDINGS
- **Critical Fix**: The old architecture allowed `supabase.from('user_progression').update({ coins: 999999 })` directly from the client via Zustand stores. This was patched by removing update grants on those specific columns and enforcing `grant_xp` and `purchase_shop_item` as the strict gates.

## DATABASE CHANGES
- Added `20260819000000_sprint_4_rpg_system.sql`.
- Modified `avatar_configs` to include all armor and cosmetic columns natively.
- Connected `title_item_id` to `achievements`.

## PLAY STORE IMPACT
- **Economy Rules**: The system rigidly enforces `coins` and `gems` as earned game currency. No fiat/real-money billing hooks or gambling mechanisms were introduced.

---
SPRINT 4 IMPLEMENTATION COMPLETE — READY FOR FINAL AUDIT
