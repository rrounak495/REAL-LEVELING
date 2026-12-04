-- Migration: 20260819000000_sprint_4_rpg_system.sql
-- Purpose: RPG Economy, Shop, Equipment, Titles, and Avatar Engine

-- 1. Economy Architecture Security
-- Revoke update privileges on coins and gems from clients so they cannot spoof balances.
REVOKE UPDATE (coins, gems) ON public.user_progression FROM authenticated, anon;

-- 2. Modify grant_xp to comprehensively handle authoritative economy (XP, Coins, Gems)
DROP FUNCTION IF EXISTS public.grant_xp;
CREATE OR REPLACE FUNCTION public.grant_xp(
  p_user_id UUID, 
  p_amount INT, -- IGNORED for security
  p_reward_type TEXT, 
  p_source TEXT, 
  p_source_id UUID,
  p_occurrence_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_progression public.user_progression%ROWTYPE;
  v_old_level INT;
  v_new_level INT;
  v_expected_xp INT := 0;
  v_expected_coins INT := 0;
  v_expected_gems INT := 0;
BEGIN
  IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  -- ENFORCE STRICT SERVER-SIDE CALCULATION
  IF p_source = 'mission' OR p_source = 'personal_task' THEN
      SELECT xp_reward, coin_reward INTO v_expected_xp, v_expected_coins
      FROM public.user_missions 
      WHERE id = p_source_id AND user_id = p_user_id;
      
      IF v_expected_xp IS NULL THEN RAISE EXCEPTION 'Mission not found or not owned by user'; END IF;
  ELSIF p_source = 'achievement' THEN
      SELECT xp_reward, coin_reward INTO v_expected_xp, v_expected_coins
      FROM public.achievements 
      WHERE id = p_source_id;
      
      IF v_expected_xp IS NULL THEN RAISE EXCEPTION 'Achievement not found'; END IF;
  ELSIF p_source = 'streak' THEN
      v_expected_xp := 500; 
      v_expected_coins := 100;
  ELSIF p_source = 'daily_completion' THEN
      v_expected_xp := 300; 
      v_expected_coins := 50;
      v_expected_gems := 10;
  ELSE
      RAISE EXCEPTION 'Unknown reward source: %', p_source;
  END IF;

  -- 1. Enforce Idempotency via rewards_history
  BEGIN
      INSERT INTO public.rewards_history (
        user_id, reward_type, source, source_id, occurrence_key, xp, coins, gems
      ) VALUES (
        p_user_id, p_reward_type, p_source, p_source_id, p_occurrence_key, v_expected_xp, v_expected_coins, v_expected_gems
      );
  EXCEPTION WHEN unique_violation THEN
      SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
      RETURN jsonb_build_object(
        'success', false, 'reason', 'already_processed',
        'total_xp', v_progression.total_xp, 'current_level', v_progression.current_level,
        'coins', v_progression.coins, 'gems', v_progression.gems
      );
  END;

  -- 2. Lock progression row for atomic update
  SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Progression state not found for user'; END IF;

  v_old_level := v_progression.current_level;

  -- 3. Calculate new level
  SELECT level INTO v_new_level 
  FROM public.progression_levels 
  WHERE required_total_xp <= (v_progression.total_xp + v_expected_xp)
  ORDER BY level DESC LIMIT 1;

  IF v_new_level IS NULL THEN v_new_level := 1; END IF;

  -- 4. Update Progression (XP + Level + Currency)
  UPDATE public.user_progression
  SET total_xp = total_xp + v_expected_xp,
      current_level = v_new_level,
      coins = coins + v_expected_coins,
      gems = gems + v_expected_gems
  WHERE id = p_user_id
  RETURNING * INTO v_progression;

  -- 5. Return updated state
  RETURN jsonb_build_object(
    'success', true,
    'total_xp', v_progression.total_xp,
    'current_level', v_progression.current_level,
    'leveled_up', v_new_level > v_old_level,
    'coins', v_progression.coins,
    'gems', v_progression.gems
  );
END;
$$;


-- 3. Authoritative Shop Purchase RPC
-- Atomically deducts currency and grants item.
DROP FUNCTION IF EXISTS public.purchase_shop_item;
CREATE OR REPLACE FUNCTION public.purchase_shop_item(p_user_id UUID, p_item_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item RECORD;
    v_progression RECORD;
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    -- Verify item exists and is purchasable
    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;
    IF v_item.unlock_method != 'ShopPurchase' THEN RAISE EXCEPTION 'Item not purchasable'; END IF;

    -- Check if already owned
    IF EXISTS (SELECT 1 FROM public.user_inventory WHERE user_id = p_user_id AND item_id = p_item_id) THEN
        RAISE EXCEPTION 'Item already owned';
    END IF;

    -- Lock progression row for atomic transaction
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id FOR UPDATE;

    -- Validate rank/level requirements
    IF v_item.required_level > v_progression.current_level THEN RAISE EXCEPTION 'Level too low'; END IF;

    -- Validate currency
    IF v_item.coin_price > 0 AND v_progression.coins < v_item.coin_price THEN
        RAISE EXCEPTION 'Insufficient coins';
    END IF;
    IF v_item.gem_price > 0 AND v_progression.gems < v_item.gem_price THEN
        RAISE EXCEPTION 'Insufficient gems';
    END IF;

    -- Deduct currency
    UPDATE public.user_progression
    SET coins = coins - v_item.coin_price,
        gems = gems - v_item.gem_price
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    -- Grant item
    INSERT INTO public.user_inventory (user_id, item_id, acquired_at)
    VALUES (p_user_id, p_item_id, now());

    -- Audit purchase
    INSERT INTO public.purchase_history (user_id, item_id, currency_used, amount_paid, purchased_at)
    VALUES (p_user_id, p_item_id, CASE WHEN v_item.gem_price > 0 THEN 'Gem' ELSE 'Coin' END, GREATEST(v_item.coin_price, v_item.gem_price), now());

    RETURN jsonb_build_object(
        'success', true,
        'coins', v_progression.coins,
        'gems', v_progression.gems
    );
END;
$$;


-- 4. Enhance equip_item to support all slots including Titles
-- Ensure avatar_configs has all modern slots
ALTER TABLE public.avatar_configs 
ADD COLUMN IF NOT EXISTS helmet_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS armor_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS weapon_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS gloves_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS boots_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS ring_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS title_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS frame_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS background_id uuid REFERENCES public.inventory_items(id) ON DELETE SET NULL;

DROP FUNCTION IF EXISTS public.equip_item;
CREATE OR REPLACE FUNCTION public.equip_item(p_user_id UUID, p_item_id UUID, p_slot TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_item RECORD;
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    -- Verify ownership
    IF NOT EXISTS (SELECT 1 FROM public.user_inventory WHERE user_id = p_user_id AND item_id = p_item_id) THEN
        RAISE EXCEPTION 'User does not own this item';
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;

    -- Validate slot strictly
    IF p_slot NOT IN (
      'hair_id', 'face_id', 'aura_id', 'outfit_id', 'eyes_id', 'accessory_id',
      'helmet_id', 'armor_id', 'weapon_id', 'gloves_id', 'boots_id', 'ring_id',
      'title_id', 'frame_id', 'background_id'
    ) THEN
        RAISE EXCEPTION 'Invalid equipment slot';
    END IF;

    -- Validate category matches slot
    -- For example, if p_slot is 'title_id', category must be 'Title'
    -- A simple check can be implemented here if category matches prefix
    -- e.g., 'title_id' -> 'Title', 'helmet_id' -> 'Helmet', 'hair_id' -> 'Hair'
    IF lower(v_item.category) != lower(replace(p_slot, '_id', '')) THEN
        RAISE EXCEPTION 'Item category does not match equip slot';
    END IF;

    EXECUTE format('UPDATE public.avatar_configs SET %I = $1 WHERE id = $2', p_slot)
    USING p_item_id, p_user_id;
END;
$$;


DROP FUNCTION IF EXISTS public.unequip_item;
CREATE OR REPLACE FUNCTION public.unequip_item(p_user_id UUID, p_slot TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    IF p_slot NOT IN (
      'hair_id', 'face_id', 'aura_id', 'outfit_id', 'eyes_id', 'accessory_id',
      'helmet_id', 'armor_id', 'weapon_id', 'gloves_id', 'boots_id', 'ring_id',
      'title_id', 'frame_id', 'background_id'
    ) THEN
        RAISE EXCEPTION 'Invalid equipment slot';
    END IF;

    EXECUTE format('UPDATE public.avatar_configs SET %I = NULL WHERE id = $1', p_slot)
    USING p_user_id;
END;
$$;


-- 5. Consolidate Titles into Achievements
-- Add an inventory item reference to achievements so unlocking an achievement grants a Title.
ALTER TABLE public.achievements 
ADD COLUMN IF NOT EXISTS title_item_id UUID REFERENCES public.inventory_items(id) ON DELETE SET NULL;

-- Re-create evaluate_achievements to also grant the title_item_id
DROP FUNCTION IF EXISTS public.evaluate_achievements;
CREATE OR REPLACE FUNCTION public.evaluate_achievements(p_user_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    description TEXT,
    requirement_type TEXT,
    requirement_value INT,
    xp_reward INT,
    coin_reward INT,
    gem_reward INT,
    badge_id UUID,
    title_item_id UUID,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_stats RECORD;
    v_progression RECORD;
    v_new_ach RECORD;
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id;
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    CREATE TEMP TABLE tmp_unlocked (
        id UUID, name TEXT, description TEXT, requirement_type TEXT, requirement_value INT,
        xp_reward INT, coin_reward INT, gem_reward INT, badge_id UUID, title_item_id UUID, created_at TIMESTAMPTZ
    ) ON COMMIT DROP;

    FOR v_new_ach IN
        SELECT a.*
        FROM public.achievements a
        LEFT JOIN public.user_achievements ua 
            ON a.id = ua.achievement_id AND ua.user_id = p_user_id
        WHERE ua.id IS NULL
        AND (
            (a.requirement_type = 'total_pushups' AND COALESCE(v_stats.total_pushups, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_squats' AND COALESCE(v_stats.total_squats, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_running_distance' AND COALESCE(v_stats.total_running_distance, 0) >= a.requirement_value) OR
            (a.requirement_type = 'longest_streak' AND COALESCE(v_stats.longest_streak, 0) >= a.requirement_value) OR
            (a.requirement_type = 'current_level' AND COALESCE(v_progression.current_level, 1) >= a.requirement_value) OR
            (a.requirement_type = 'total_workouts' AND COALESCE(v_stats.total_workouts, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_water_intake' AND COALESCE(v_stats.total_water_intake, 0) >= a.requirement_value)
        )
    LOOP
        BEGIN
            INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
            VALUES (p_user_id, v_new_ach.id, now());

            IF v_new_ach.xp_reward > 0 THEN
                PERFORM public.grant_xp(p_user_id, 0, 'achievement_unlock', 'achievement', v_new_ach.id, 'achievement_unlock_' || v_new_ach.id);
            END IF;
            
            -- Grant the linked Title (Inventory Item) automatically
            IF v_new_ach.title_item_id IS NOT NULL THEN
                INSERT INTO public.user_inventory (user_id, item_id, acquired_at)
                VALUES (p_user_id, v_new_ach.title_item_id, now())
                ON CONFLICT DO NOTHING;
            END IF;
            
            INSERT INTO tmp_unlocked VALUES (
                v_new_ach.id, v_new_ach.name, v_new_ach.description, 
                v_new_ach.requirement_type, v_new_ach.requirement_value, 
                v_new_ach.xp_reward, v_new_ach.coin_reward, v_new_ach.gem_reward, 
                v_new_ach.badge_id, v_new_ach.title_item_id, v_new_ach.created_at
            );
        EXCEPTION WHEN unique_violation THEN
            NULL;
        END;
    END LOOP;

    RETURN QUERY SELECT * FROM tmp_unlocked;
END;
$$;
