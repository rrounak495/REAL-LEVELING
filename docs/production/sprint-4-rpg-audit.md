# Sprint 4 — RPG & Character System (Audit & Architecture)

## 1. Existing Systems Discovered
- **Inventory Engine**: `inventory_items` and `user_inventory` are properly defined in `20260713231600_sprint_6_inventory.sql`. A basic set of authoritative RPCs (`equip_item`, `unequip_item`, `grant_inventory_item`) exists in `20260814000000_sprint_2c_inventory_engine.sql`.
- **Shop System**: `shop_items` table maps to `inventory_items`. The `purchase_shop_item` RPC exists but it is critically incomplete (it assumes costs are checked elsewhere and does not deduct currency).
- **Economy**: `user_progression` is the authoritative source for `coins` and `gems`. However, `ProgressionService.ts` currently performs direct client-side mutations (using `updateProgression` to write the new balance), which violates the "client cannot modify balances" rule.
- **Avatar Evolution**: The deprecated `avatar_unlocks` and `user_avatar_unlocks` exist in `sprint_5_avatar.sql` but will be ignored as requested. The source of truth for visuals is the `avatar-assets` folder containing `level 1, 10, 25, 50, 75, 100` JPGs for both `male` and `female`.
- **Titles**: `inventory_items` supports `category = 'Title'`, and `avatar_configs` has a `title_id` column. We will reuse this existing setup rather than building a custom titles system.

## 2. Security Vulnerabilities Found
- **Client Currency Mutations**: The client can currently send arbitrary `coins` and `gems` values via `supabase.from('user_progression').update()`. 
- **Purchase Spoofing**: `purchase_shop_item` RPC inserts into `user_inventory` without verifying the user has enough coins/gems, and it does not deduct the price.

## 3. Architecture Resolution Plan

### A. Economy Refactor
- Revoke direct `UPDATE` privileges on `coins` and `gems` in `user_progression` from the authenticated client (similar to how `total_xp` is locked down).
- Ensure all rewards funnel through the idempotent `grant_xp` RPC, and update `grant_xp` to properly handle and accumulate `coins` and `gems` based on the configuration rather than blindly accepting client parameters.

### B. Shop & Purchase RPC
- Rebuild `purchase_shop_item` RPC. It must:
  1. Lock the `user_progression` row for the user.
  2. Verify the item's `coin_price` and `gem_price`.
  3. Verify the user has sufficient balances.
  4. Deduct the balances atomically.
  5. Insert the item into `user_inventory`.
  6. Insert the audit log into `purchase_history`.

### C. Titles & Equipment
- Create an admin/seed script to insert the Titles as `inventory_items` with `category = 'Title'`.
- Verify that `equip_item` correctly accepts `title_id`. Note: `equip_item` currently hardcodes the valid slots to `('hair_id', 'face_id', 'aura_id', 'outfit_id', 'eyes_id', 'accessory_id')`. It needs to be updated to support the full RPG suite (`title_id`, `helmet_id`, `weapon_id`, etc.).

### D. Avatar Evolution 
- Delete references to the old `avatar_unlocks` system in the codebase if any exist.
- Build a utility to determine the correct asset (`avatar-assets/male/male level 25.jpg`, etc.) based on `user_progression.current_level` and `user_profile.gender`.
- Map the thresholds exactly as provided: Level 1, 10, 25, 50, 75, 100.

### E. Inventory Polish
- Convert the UI to group items by `category` (Title, Weapon, Aura, etc.).
- Introduce rarity styling (Common, Rare, Epic, Legendary).
- Connect directly to the authoritative backend RPCs for mutations.

## 4. Next Steps
The architecture audit is complete, and no conflicts remain. I will proceed with creating an Implementation Plan for user approval based on these resolved paths.
