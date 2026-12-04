# Sprint 2C Inventory & Equipment Audit

## 1. Architectural Conflict Discovered

During the initial audit of the REAL LEVELING codebase, a major architectural split was discovered regarding how Inventory and Equipment are handled.

There are currently two entirely parallel and conflicting inventory systems in the codebase:

### System A: The "Sprint 5" Avatar Unlocks (Legacy)
- **Migrations**: `20260707105242_sprint_5_avatar.sql`
- **Tables**: `avatar_unlocks`, `user_avatar_unlocks`
- **Frontend Usage**: `src/db/repositories/supabase/InventoryRepository.ts` currently fetches from these legacy tables.
- **State**: The `inventory.store.ts` (Zustand) fetches from this repository.

### System B: The "Sprint 6" Inventory Items (New / Intended Source of Truth)
- **Migrations**: `20260713231600_sprint_6_inventory.sql`
- **Tables**: `inventory_items`, `user_inventory`, `shop_items`, `purchase_history`
- **Frontend Usage**: A completely disconnected `src/features/inventory/repositories/InventoryRepository.ts` exists but is currently completely disconnected and not exported to the rest of the application.
- **Schema Enhancements**: This migration actively alters `avatar_configs` to link `hair_id`, `face_id`, and `aura_id` directly to `inventory_items(id)`.

## 2. Phase 2: Inventory Source of Truth

To resolve this conflict without mutating existing deployed migrations, we must establish **System B** (`inventory_items` and `user_inventory`) as the strict authoritative source of truth.

- **Item definitions**: `public.inventory_items`
- **Item ownership**: `public.user_inventory`
- **Equipped state**: `public.avatar_configs`
- **Shop catalog**: `public.shop_items`
- **Purchase history**: `public.purchase_history`

The frontend must completely abandon the `avatar_unlocks` table.

## 3. Phase 3: Ownership Security

The existing RLS on `user_inventory` in Sprint 6 is:
```sql
CREATE POLICY "Users can insert into their own inventory."
    ON public.user_inventory FOR INSERT
    WITH CHECK (auth.uid() = user_id);
```
**This is profoundly unsafe.** A client can arbitrarily insert ownership records for any `item_id`. This must be revoked.

## 4. Phase 5 & 12: UI and Query Integration
The current `InventoryScreen.tsx` is an older component located in `src/screens` that relies on the deprecated Zustand `inventory.store.ts`. This store caches ownership insecurely and duplicates backend state.

The new implementation will:
1. Deprecate the old Zustand `inventory.store.ts`.
2. Move to `useInventoryQueries.ts` (TanStack Query) for fetching `inventory_items` and `user_inventory`.
3. Create `equip_item` backend RPC to handle equipment mutation securely.
4. Replace the Profile -> "Coming Soon" inventory alert with a new Expo Router `app/(app)/profile/inventory.tsx` mapping to a refactored `InventoryScreen.tsx`.

## Conclusion
I have documented this architectural conflict and created the `implementation_plan.md` to resolve it securely. I am stopping here as instructed to await your approval on the plan.
