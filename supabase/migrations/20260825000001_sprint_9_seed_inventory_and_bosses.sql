-- 20260825000001_sprint_9_seed_inventory_and_bosses.sql

-- ==============================================================================
-- 1. SEED: inventory_items
-- ==============================================================================
-- We copy the initial shop items from avatar_unlocks to inventory_items, 
-- ensuring they exist in the authoritative table for the shop to sell.
INSERT INTO public.inventory_items (
    id, name, description, category, rarity, required_level, 
    coin_price, gem_price, unlock_method
)
SELECT 
    id, name, description, category, 'common' as rarity, COALESCE(required_level, 1) as required_level, 
    100 as coin_price, 0 as gem_price, 
    -- Map 'shop' to 'ShopPurchase' if needed, though ShopPurchase is usually for shop items
    'ShopPurchase' as unlock_method
FROM public.avatar_unlocks
ON CONFLICT (id) DO NOTHING;

-- Also seed a few standard items if avatar_unlocks was empty
INSERT INTO public.inventory_items (
    id, name, description, category, rarity, required_level, coin_price, gem_price, unlock_method
) VALUES 
(gen_random_uuid(), 'Wooden Sword', 'A basic training sword.', 'weapon', 'common', 1, 100, 0, 'ShopPurchase'),
(gen_random_uuid(), 'Iron Longsword', 'Standard issue hunter weapon.', 'weapon', 'uncommon', 5, 500, 0, 'ShopPurchase'),
(gen_random_uuid(), 'Shadow Dagger', 'A fast dagger for stealth.', 'weapon', 'rare', 10, 1500, 50, 'ShopPurchase'),
(gen_random_uuid(), 'Leather Armor', 'Basic protection.', 'armor', 'common', 1, 200, 0, 'ShopPurchase')
ON CONFLICT DO NOTHING;


-- ==============================================================================
-- 2. SEED: bosses & boss_objectives
-- ==============================================================================

