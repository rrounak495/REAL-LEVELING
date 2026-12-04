-- ==============================================================================
-- MIGRATION: 20260921000000_security_remediation_and_lockdown.sql
-- Description: Comprehensive database security hardening, column protections,
--              NULL-safe authorization checks, personal task capping, and atomic
--              onboarding RPC.
-- ==============================================================================

-- 1. REVOKE DIRECT WRITES ON PROGRESSION & STATS
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_progression FROM authenticated, anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_stats FROM authenticated, anon, PUBLIC;
GRANT SELECT ON TABLE public.user_progression TO authenticated, anon;
GRANT SELECT ON TABLE public.user_stats TO authenticated, anon;

-- 2. COLUMN PROTECTION TRIGGERS (Keyed on current_user IN ('authenticated', 'anon'))

-- 2.1 Profiles protection: prevent direct modification of system/billing flags
CREATE OR REPLACE FUNCTION public.protect_profile_system_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF NEW.premium_status IS DISTINCT FROM OLD.premium_status THEN
            RAISE EXCEPTION 'Direct update of premium_status is prohibited';
        END IF;
        IF NEW.onboarding_status IS DISTINCT FROM OLD.onboarding_status THEN
            RAISE EXCEPTION 'Direct update of onboarding_status is prohibited. Use complete_onboarding RPC.';
        END IF;
        IF NEW.onboarding_completed_at IS DISTINCT FROM OLD.onboarding_completed_at THEN
            RAISE EXCEPTION 'Direct update of onboarding_completed_at is prohibited. Use complete_onboarding RPC.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_system_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_system_columns
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_profile_system_columns();

-- 2.2 User Skills protection: prevent direct modification of XP and Level
CREATE OR REPLACE FUNCTION public.protect_user_skills_system_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF NEW.current_xp IS DISTINCT FROM OLD.current_xp OR NEW.current_level IS DISTINCT FROM OLD.current_level THEN
            RAISE EXCEPTION 'Direct update of user skill progression is prohibited';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_skills_system_columns ON public.user_skills;
CREATE TRIGGER trg_protect_user_skills_system_columns
    BEFORE UPDATE ON public.user_skills
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_user_skills_system_columns();

-- 2.3 User Missions protection: prohibit modifying system missions or directly completing missions
CREATE OR REPLACE FUNCTION public.protect_user_missions_system_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF OLD.mission_type != 'personal' THEN
            RAISE EXCEPTION 'Direct update of system missions is prohibited. Use complete_mission RPC.';
        END IF;
        IF NEW.is_completed IS DISTINCT FROM OLD.is_completed AND NEW.is_completed = true THEN
            RAISE EXCEPTION 'Direct completion of missions is prohibited. Use complete_mission RPC.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_missions_system_columns ON public.user_missions;
CREATE TRIGGER trg_protect_user_missions_system_columns
    BEFORE UPDATE ON public.user_missions
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_user_missions_system_columns();

-- 2.4 Avatar Configs Equipment validation: ensure equipped items are owned or default/free
CREATE OR REPLACE FUNCTION public.protect_avatar_configs_equipment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_slot TEXT;
    v_item_id UUID;
    v_is_valid BOOLEAN;
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        FOREACH v_slot IN ARRAY ARRAY[
            'helmet_id', 'armor_id', 'weapon_id', 'gloves_id', 'boots_id', 
            'ring_id', 'title_id', 'frame_id', 'background_id', 'animation_id', 'face_id'
        ]
        LOOP
            EXECUTE format('SELECT ($1).%I', v_slot) INTO v_item_id USING NEW;
            IF v_item_id IS NOT NULL THEN
                -- Check if user owns the item OR if it is a default/free item
                SELECT (
                    EXISTS (SELECT 1 FROM public.user_inventory WHERE user_id = NEW.id AND item_id = v_item_id)
                    OR
                    EXISTS (
                        SELECT 1 FROM public.inventory_items 
                        WHERE id = v_item_id 
                          AND (unlock_method = 'Default' OR (coin_price = 0 AND gem_price = 0 AND required_level <= 1))
                    )
                ) INTO v_is_valid;

                IF NOT v_is_valid THEN
                    RAISE EXCEPTION 'Cannot equip item %: user does not own this item', v_item_id;
                END IF;
            END IF;
        END LOOP;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_avatar_configs_equipment ON public.avatar_configs;
CREATE TRIGGER trg_protect_avatar_configs_equipment
    BEFORE INSERT OR UPDATE ON public.avatar_configs
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_avatar_configs_equipment();

-- 3. HARDEN SECURITY DEFINER FUNCTIONS (NULL-safe auth checks & personal task capping)

-- 3.1 add_daily_progress
CREATE OR REPLACE FUNCTION public.add_daily_progress(p_user_id uuid, p_points integer)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_state public.system_user_state%ROWTYPE;
  v_new_score INT;
  v_new_chest_status TEXT;
  v_result JSONB;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_state 
  FROM public.system_user_state 
  WHERE user_id = p_user_id 
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.system_user_state (user_id, daily_progress_score, daily_chest_status)
    VALUES (p_user_id, LEAST(p_points, 100), CASE WHEN p_points >= 100 THEN 'ready' ELSE 'charging' END)
    RETURNING * INTO v_state;
  ELSE
    v_new_score := LEAST(v_state.daily_progress_score + p_points, 100);
    
    IF v_new_score >= 100 AND v_state.daily_chest_status IN ('locked', 'charging') THEN
      v_new_chest_status := 'ready';
    ELSE
      v_new_chest_status := v_state.daily_chest_status;
      IF v_new_chest_status = 'locked' AND v_new_score > 0 THEN
        v_new_chest_status := 'charging';
      END IF;
    END IF;

    UPDATE public.system_user_state
    SET 
      daily_progress_score = v_new_score,
      daily_chest_status = v_new_chest_status,
      last_progress_date = now(),
      updated_at = now()
    WHERE user_id = p_user_id
    RETURNING * INTO v_state;
  END IF;

  v_result := jsonb_build_object(
    'success', true,
    'daily_progress_score', v_state.daily_progress_score,
    'daily_chest_status', v_state.daily_chest_status
  );

  RETURN v_result;
END;
$function$;

-- 3.2 claim_daily_chest
CREATE OR REPLACE FUNCTION public.claim_daily_chest(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_state public.system_user_state%ROWTYPE;
BEGIN
  IF auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_state 
  FROM public.system_user_state 
  WHERE user_id = p_user_id 
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'System state not found');
  END IF;

  IF v_state.daily_chest_status != 'ready' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Chest is not ready');
  END IF;

  UPDATE public.system_user_state
  SET 
    daily_chest_status = 'claimed',
    updated_at = now()
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object('success', true);
END;
$function$;

-- 3.3 complete_mission with NULL-safe check, personal task reward capping & daily cap
CREATE OR REPLACE FUNCTION public.complete_mission(
    p_user_id uuid, 
    p_mission_id uuid, 
    p_proof_type text DEFAULT NULL::text, 
    p_proof_url text DEFAULT NULL::text, 
    p_proof_text text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_mission public.user_missions%ROWTYPE;
    v_progression public.user_progression%ROWTYPE;
    v_streak_result JSONB;
    v_mission_result JSONB;
    v_streak_bonus_result JSONB;
    v_daily_bonus_result JSONB;
    v_unlocked_achievements JSON := '[]'::json;
    v_score INT;
    v_streak INT;
    v_is_new_day BOOLEAN;
    v_total_xp INT := 0;
    v_total_coins INT := 0;
    v_total_gems INT := 0;
    v_leveled_up BOOLEAN := false;
    v_streak_awarded BOOLEAN := false;
    v_perfect_day_awarded BOOLEAN := false;
    v_final_level INT;
    v_extracted_reps INT;
    v_personal_daily_xp INT := 0;
    v_task_xp INT := 0;
    v_task_coins INT := 0;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    -- Lock mission row
    SELECT * INTO v_mission
    FROM public.user_missions
    WHERE id = p_mission_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Mission not found');
    END IF;

    IF v_mission.is_completed THEN
        RETURN jsonb_build_object('success', true, 'message', 'Already completed');
    END IF;

    -- Update mission status
    UPDATE public.user_missions
    SET is_completed = true,
        current_progress = required_count,
        updated_at = now()
    WHERE id = p_mission_id;

    -- Store proof if provided
    IF p_proof_type IS NOT NULL THEN
        INSERT INTO public.mission_proofs (user_id, mission_id, proof_type, proof_url, proof_text)
        VALUES (p_user_id, p_mission_id, p_proof_type, p_proof_url, p_proof_text);
    END IF;

    -- Extract reps for fitness stats
    v_extracted_reps := COALESCE((substring(v_mission.title from '([0-9]+)'))::integer, v_mission.required_count);
    IF v_extracted_reps IS NULL OR v_extracted_reps <= 0 THEN
        v_extracted_reps := v_mission.required_count;
    END IF;

    -- Securely update fitness stats
    INSERT INTO public.user_stats (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1,
        total_pushups = total_pushups + (CASE WHEN v_mission.title ILIKE '%push%up%' OR v_mission.title ILIKE '%pushup%' THEN v_extracted_reps ELSE 0 END),
        total_squats = total_squats + (CASE WHEN v_mission.title ILIKE '%squat%' THEN v_extracted_reps ELSE 0 END),
        total_running_distance = total_running_distance + (CASE WHEN v_mission.title ILIKE '%run%' THEN v_extracted_reps ELSE 0 END),
        total_water_intake = total_water_intake + (CASE WHEN v_mission.title ILIKE '%water%' THEN v_extracted_reps ELSE 0 END),
        total_cardio_sessions = total_cardio_sessions + (CASE WHEN v_mission.category = 'CARDIO' THEN 1 ELSE 0 END),
        total_stretch_sessions = total_stretch_sessions + (CASE WHEN v_mission.category = 'MOBILITY' OR v_mission.title ILIKE '%stretch%' THEN 1 ELSE 0 END),
        total_sleep_days = total_sleep_days + (CASE WHEN v_mission.category = 'RECOVERY' OR v_mission.title ILIKE '%sleep%' THEN 1 ELSE 0 END)
    WHERE user_id = p_user_id;

    -- Update daily progress score
    PERFORM public.add_daily_progress(p_user_id, 10);

    -- Securely invoke streak calculation BEFORE granting XP
    v_streak_result := public.record_daily_activity(p_user_id);
    v_streak := (v_streak_result->>'current_streak')::int;
    v_is_new_day := (v_streak_result->>'is_new_day')::boolean;

    -- Authoritative Reward Calculation (Client cannot dictate amounts)
    IF v_mission.mission_type = 'personal' THEN
        -- Check daily cumulative personal task XP (Max 100 XP/day)
        SELECT COALESCE(SUM(xp), 0) INTO v_personal_daily_xp
        FROM public.rewards_history
        WHERE user_id = p_user_id
          AND source = 'personal_task'
          AND (created_at AT TIME ZONE 'UTC')::DATE = (NOW() AT TIME ZONE 'UTC')::DATE;

        -- Base reward is 20 XP, capped by remaining daily allowance
        v_task_xp := LEAST(20, GREATEST(0, 100 - v_personal_daily_xp));
        v_task_coins := CASE WHEN v_task_xp > 0 THEN 5 ELSE 0 END;
    ELSE
        -- System mission: capped at 100 XP, 20 coins
        v_task_xp := LEAST(COALESCE(v_mission.xp_reward, 50), 100);
        v_task_coins := LEAST(COALESCE(v_mission.coin_reward, 10), 20);
    END IF;

    -- 1. Grant Base XP & Coins authoritatively
    v_mission_result := public.grant_xp(
        p_user_id, 
        v_task_xp, 
        'xp', 
        CASE WHEN v_mission.mission_type = 'personal' THEN 'personal_task' ELSE 'mission' END, 
        p_mission_id, 
        p_mission_id::text,
        v_mission.title,
        v_task_coins,
        0
    );

    IF (v_mission_result->>'success')::boolean THEN
        v_total_xp := v_total_xp + v_task_xp;
        v_total_coins := v_total_coins + v_task_coins;
        IF (v_mission_result->>'leveled_up')::boolean THEN v_leveled_up := true; END IF;
        v_final_level := (v_mission_result->>'current_level')::int;
    END IF;

    -- 2. Process Streak Bonus (every 7-day milestone)
    IF v_is_new_day AND v_streak > 1 AND v_streak % 7 = 0 THEN
        v_streak_bonus_result := public.grant_xp(
            p_user_id, 500, 'xp', 'streak', p_mission_id, 'streak_' || v_streak,
            v_streak || ' Day Streak Bonus', 100, 0
        );
        IF (v_streak_bonus_result->>'success')::boolean AND (v_streak_bonus_result->>'reason') IS NULL THEN
            v_streak_awarded := true;
            v_total_xp := v_total_xp + 500;
            v_total_coins := v_total_coins + 100;
            IF (v_streak_bonus_result->>'leveled_up')::boolean THEN v_leveled_up := true; END IF;
            v_final_level := (v_streak_bonus_result->>'current_level')::int;
        END IF;
    END IF;

    -- 3. Perfect Completion Bonus
    SELECT daily_progress_score INTO v_score FROM public.system_user_state WHERE user_id = p_user_id;
    IF v_score >= 100 THEN
        v_daily_bonus_result := public.grant_xp(
            p_user_id, 300, 'xp', 'daily_completion', p_user_id, 'perfect_day_' || (NOW() AT TIME ZONE 'UTC')::DATE::TEXT,
            'Daily Objectives Cleared', 50, 10
        );
        IF (v_daily_bonus_result->>'success')::boolean AND (v_daily_bonus_result->>'reason') IS NULL THEN
            v_perfect_day_awarded := true;
            v_total_xp := v_total_xp + 300;
            v_total_coins := v_total_coins + 50;
            v_total_gems := v_total_gems + 10;
            IF (v_daily_bonus_result->>'leveled_up')::boolean THEN v_leveled_up := true; END IF;
            v_final_level := (v_daily_bonus_result->>'current_level')::int;
        END IF;
    END IF;

    -- 4. Evaluate Achievements Atomically
    SELECT COALESCE(json_agg(row_to_json(ach)), '[]'::json) INTO v_unlocked_achievements
    FROM public.evaluate_achievements(p_user_id) ach;

    -- Fetch Final Progression State
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'base_xp_awarded', v_task_xp,
        'base_coins_awarded', v_task_coins,
        'streak_data', v_streak_result,
        'streak_awarded', v_streak_awarded,
        'streak_bonus_xp', CASE WHEN v_streak_awarded THEN 500 ELSE 0 END,
        'streak_bonus_coins', CASE WHEN v_streak_awarded THEN 100 ELSE 0 END,
        'perfect_day_awarded', v_perfect_day_awarded,
        'perfect_day_bonus_xp', CASE WHEN v_perfect_day_awarded THEN 300 ELSE 0 END,
        'perfect_day_bonus_gems', CASE WHEN v_perfect_day_awarded THEN 10 ELSE 0 END,
        'total_xp_awarded', v_total_xp,
        'total_coins_awarded', v_total_coins,
        'total_gems_awarded', v_total_gems,
        'leveled_up', v_leveled_up,
        'current_level', COALESCE(v_progression.current_level, v_final_level),
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_gems', v_progression.gems,
        'unlocked_achievements', v_unlocked_achievements::jsonb
    );
END;
$function$;

-- 3.4 equip_item NULL-safe check
CREATE OR REPLACE FUNCTION public.equip_item(p_user_id uuid, p_item_id uuid, p_slot text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_item RECORD;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    -- Verify ownership or default/free item
    IF NOT EXISTS (
        SELECT 1 FROM public.user_inventory WHERE user_id = p_user_id AND item_id = p_item_id
    ) AND NOT EXISTS (
        SELECT 1 FROM public.inventory_items WHERE id = p_item_id AND (unlock_method = 'Default' OR (coin_price = 0 AND gem_price = 0))
    ) THEN
        RAISE EXCEPTION 'User does not own this item';
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;

    IF p_slot NOT IN (
      'hair_id', 'face_id', 'aura_id', 'outfit_id', 'eyes_id', 'accessory_id',
      'helmet_id', 'armor_id', 'weapon_id', 'gloves_id', 'boots_id', 'ring_id',
      'title_id', 'frame_id', 'background_id'
    ) THEN
        RAISE EXCEPTION 'Invalid equipment slot';
    END IF;

    IF lower(v_item.category) != lower(replace(p_slot, '_id', '')) THEN
        RAISE EXCEPTION 'Item category does not match equip slot';
    END IF;

    EXECUTE format('UPDATE public.avatar_configs SET %I = $1 WHERE id = $2', p_slot)
    USING p_item_id, p_user_id;
END;
$function$;

-- 3.5 unequip_item NULL-safe check
CREATE OR REPLACE FUNCTION public.unequip_item(p_user_id uuid, p_slot text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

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
$function$;

-- 3.6 purchase_shop_item NULL-safe check
CREATE OR REPLACE FUNCTION public.purchase_shop_item(p_user_id uuid, p_item_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_item RECORD;
    v_progression RECORD;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT * INTO v_item FROM public.inventory_items WHERE id = p_item_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'Item not found'; END IF;
    IF v_item.unlock_method != 'ShopPurchase' THEN RAISE EXCEPTION 'Item not purchasable'; END IF;

    IF EXISTS (SELECT 1 FROM public.user_inventory WHERE user_id = p_user_id AND item_id = p_item_id) THEN
        RAISE EXCEPTION 'Item already owned';
    END IF;

    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id FOR UPDATE;

    IF v_item.required_level > v_progression.current_level THEN RAISE EXCEPTION 'Level too low'; END IF;

    IF v_item.coin_price > 0 AND v_progression.coins < v_item.coin_price THEN
        RAISE EXCEPTION 'Insufficient coins';
    END IF;
    IF v_item.gem_price > 0 AND v_progression.gems < v_item.gem_price THEN
        RAISE EXCEPTION 'Insufficient gems';
    END IF;

    UPDATE public.user_progression
    SET coins = coins - v_item.coin_price,
        gems = gems - v_item.gem_price
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    INSERT INTO public.user_inventory (user_id, item_id, acquired_at)
    VALUES (p_user_id, p_item_id, now());

    INSERT INTO public.purchase_history (user_id, item_id, currency_used, amount_paid, purchased_at)
    VALUES (p_user_id, p_item_id, CASE WHEN v_item.gem_price > 0 THEN 'Gem' ELSE 'Coin' END, GREATEST(v_item.coin_price, v_item.gem_price), now());

    RETURN jsonb_build_object(
        'success', true,
        'coins', v_progression.coins,
        'gems', v_progression.gems
    );
END;
$function$;

-- 3.7 evaluate_achievements NULL-safe check
CREATE OR REPLACE FUNCTION public.evaluate_achievements(p_user_id uuid)
RETURNS TABLE(id uuid, name text, description text, requirement_type text, requirement_value integer, xp_reward integer, coin_reward integer, gem_reward integer, badge_id uuid, title_item_id uuid, created_at timestamp with time zone)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_stats RECORD;
    v_progression RECORD;
    v_new_ach RECORD;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT * INTO v_stats FROM public.user_stats s WHERE s.user_id = p_user_id;
    SELECT * INTO v_progression FROM public.user_progression p WHERE p.id = p_user_id;

    CREATE TEMP TABLE IF NOT EXISTS tmp_unlocked (
        ach_id UUID, ach_name TEXT, ach_desc TEXT, ach_req_type TEXT, ach_req_val INT,
        ach_xp INT, ach_coins INT, ach_gems INT, ach_badge UUID, ach_title UUID, ach_created TIMESTAMPTZ
    ) ON COMMIT DROP;
    TRUNCATE TABLE tmp_unlocked;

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

            IF COALESCE(v_new_ach.xp_reward, 0) > 0 OR COALESCE(v_new_ach.coin_reward, 0) > 0 OR COALESCE(v_new_ach.gem_reward, 0) > 0 THEN
                PERFORM public.grant_xp(
                    p_user_id,
                    COALESCE(v_new_ach.xp_reward, 0),
                    'achievement_unlock',
                    'achievement',
                    v_new_ach.id,
                    'achievement_unlock_' || v_new_ach.id,
                    v_new_ach.name,
                    COALESCE(v_new_ach.coin_reward, 0),
                    COALESCE(v_new_ach.gem_reward, 0)
                );
            END IF;
            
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

    RETURN QUERY 
    SELECT t.ach_id, t.ach_name, t.ach_desc, t.ach_req_type, t.ach_req_val, 
           t.ach_xp, t.ach_coins, t.ach_gems, t.ach_badge, t.ach_title, t.ach_created 
    FROM tmp_unlocked t;
END;
$function$;

-- 3.8 record_daily_activity, recover_streak, forfeit_streak_recovery, evaluate_level_milestones NULL-safe checks
CREATE OR REPLACE FUNCTION public.record_daily_activity(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
    v_days_missed INT;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;

    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO public.user_stats (
            user_id, last_activity_date, current_streak, longest_streak, streak_status, available_recoveries
        )
        VALUES (
            p_user_id, v_local_date, 1, 1, 'active', 1
        )
        RETURNING * INTO v_stats;
        
        RETURN jsonb_build_object(
            'success', true,
            'status', 'active',
            'current_streak', 1,
            'longest_streak', 1,
            'available_recoveries', 1,
            'is_new_day', true
        );
    END IF;

    IF v_stats.last_activity_date = v_local_date THEN
        RETURN jsonb_build_object(
            'success', true,
            'status', v_stats.streak_status,
            'current_streak', v_stats.current_streak,
            'longest_streak', v_stats.longest_streak,
            'available_recoveries', v_stats.available_recoveries,
            'is_new_day', false
        );
    END IF;

    IF v_stats.last_activity_date IS NULL THEN
        v_stats.current_streak := 1;
        v_stats.longest_streak := GREATEST(v_stats.longest_streak, 1);
        v_stats.streak_status := 'active';
        v_stats.last_activity_date := v_local_date;
        v_days_missed := 0;
    ELSE
        v_days_missed := (v_local_date - v_stats.last_activity_date) - 1;

        IF v_days_missed <= 0 THEN
            v_stats.current_streak := v_stats.current_streak + 1;
            IF v_stats.current_streak > v_stats.longest_streak THEN
                v_stats.longest_streak := v_stats.current_streak;
                BEGIN
                    PERFORM public.evaluate_achievements(p_user_id);
                EXCEPTION WHEN OTHERS THEN
                END;
            END IF;
            v_stats.streak_status := 'active';
            v_stats.last_activity_date := v_local_date;
        ELSE
            v_stats.current_streak := 1;
            v_stats.streak_status := 'active';
            v_stats.last_activity_date := v_local_date;
        END IF;
    END IF;

    UPDATE public.user_stats
    SET current_streak = v_stats.current_streak,
        longest_streak = v_stats.longest_streak,
        streak_status = v_stats.streak_status,
        last_activity_date = v_stats.last_activity_date,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'status', v_stats.streak_status,
        'current_streak', v_stats.current_streak,
        'longest_streak', v_stats.longest_streak,
        'available_recoveries', v_stats.available_recoveries,
        'missed_days', GREATEST(0, v_days_missed),
        'is_new_day', true
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.recover_streak(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    
    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF v_stats.streak_status != 'recovery_pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recovery pending.');
    END IF;

    IF v_stats.available_recoveries <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recoveries available.');
    END IF;

    v_stats.available_recoveries := v_stats.available_recoveries - 1;
    v_stats.current_streak := v_stats.current_streak + 1;
    IF v_stats.current_streak > v_stats.longest_streak THEN
        v_stats.longest_streak := v_stats.current_streak;
        BEGIN
            PERFORM public.evaluate_achievements(p_user_id);
        EXCEPTION WHEN OTHERS THEN
        END;
    END IF;
    v_stats.streak_status := 'active';
    v_stats.last_activity_date := v_local_date;

    UPDATE public.user_stats
    SET available_recoveries = v_stats.available_recoveries,
        current_streak = v_stats.current_streak,
        longest_streak = v_stats.longest_streak,
        streak_status = v_stats.streak_status,
        last_activity_date = v_stats.last_activity_date,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'status', v_stats.streak_status,
        'current_streak', v_stats.current_streak,
        'longest_streak', v_stats.longest_streak,
        'available_recoveries', v_stats.available_recoveries
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.forfeit_streak_recovery(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    
    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF v_stats.streak_status != 'recovery_pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recovery pending to forfeit.');
    END IF;

    v_stats.current_streak := 1;
    v_stats.streak_status := 'active';
    v_stats.last_activity_date := v_local_date;

    UPDATE public.user_stats
    SET current_streak = v_stats.current_streak,
        streak_status = v_stats.streak_status,
        last_activity_date = v_stats.last_activity_date,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'status', v_stats.streak_status,
        'current_streak', v_stats.current_streak,
        'longest_streak', v_stats.longest_streak
    );
END;
$function$;

CREATE OR REPLACE FUNCTION public.evaluate_level_milestones(p_user_id uuid)
RETURNS TABLE(milestone_level integer, item_id uuid, status text, item_name text, item_category text, item_description text, unlocked_at timestamp with time zone, claimed_at timestamp with time zone)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_user_level INT;
    v_already_granted BOOLEAN;
    v_chosen_item RECORD;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT COALESCE(current_level, 1) INTO v_user_level
    FROM public.user_progression
    WHERE id = p_user_id;

    IF v_user_level >= 20 THEN
        SELECT EXISTS (
            SELECT 1 FROM public.user_milestone_rewards
            WHERE user_id = p_user_id AND milestone_level = 20
        ) INTO v_already_granted;

        IF NOT v_already_granted THEN
            SELECT ii.id, ii.name, ii.category, ii.description INTO v_chosen_item
            FROM public.inventory_items ii
            WHERE ii.required_level = 20
            ORDER BY random()
            LIMIT 1;

            IF v_chosen_item.id IS NOT NULL THEN
                BEGIN
                    INSERT INTO public.user_milestone_rewards (
                        user_id, milestone_level, item_id, status, unlocked_at
                    ) VALUES (
                        p_user_id, 20, v_chosen_item.id, 'available', now()
                    );
                EXCEPTION WHEN unique_violation THEN
                    NULL;
                END;
            END IF;
        END IF;
    END IF;

    RETURN QUERY
    SELECT 
        umr.milestone_level,
        umr.item_id,
        umr.status,
        ii.name,
        ii.category,
        ii.description,
        umr.unlocked_at,
        umr.claimed_at
    FROM public.user_milestone_rewards umr
    JOIN public.inventory_items ii ON ii.id = umr.item_id
    WHERE umr.user_id = p_user_id
    ORDER BY umr.milestone_level ASC;
END;
$function$;

-- 4. ATOMIC COMPLETE ONBOARDING RPC
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text,
    p_display_name text,
    p_fitness_goal text,
    p_fitness_experience text,
    p_training_location text,
    p_available_daily_time integer,
    p_gender text,
    p_skill_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_user_id UUID;
    v_clean_username TEXT;
    v_clean_display_name TEXT;
    v_skill_id UUID;
    v_existing_skill_count INT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: User is not authenticated';
    END IF;

    -- Validate username
    v_clean_username := lower(trim(p_username));
    IF char_length(v_clean_username) < 3 OR char_length(v_clean_username) > 20 THEN
        RAISE EXCEPTION 'Username must be between 3 and 20 characters';
    END IF;

    IF v_clean_username !~ '^[a-zA-Z0-9_]+$' THEN
        RAISE EXCEPTION 'Username can only contain alphanumeric characters and underscores';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE lower(username) = v_clean_username AND id != v_user_id
    ) THEN
        RAISE EXCEPTION 'Username is already taken';
    END IF;

    -- Validate fitness attributes
    IF p_fitness_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness') THEN
        RAISE EXCEPTION 'Invalid fitness goal: %', p_fitness_goal;
    END IF;

    IF p_fitness_experience NOT IN ('beginner', 'intermediate', 'experienced') THEN
        RAISE EXCEPTION 'Invalid fitness experience: %', p_fitness_experience;
    END IF;

    IF p_training_location NOT IN ('home', 'gym', 'both') THEN
        RAISE EXCEPTION 'Invalid training location: %', p_training_location;
    END IF;

    IF p_available_daily_time NOT IN (15, 30, 45, 60) THEN
        RAISE EXCEPTION 'Invalid available daily time: %', p_available_daily_time;
    END IF;

    IF p_gender NOT IN ('male', 'female') THEN
        RAISE EXCEPTION 'Invalid gender selection: %', p_gender;
    END IF;

    -- Validate skills (max 5)
    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 5 THEN
        RAISE EXCEPTION 'Cannot select more than 5 initial skills';
    END IF;

    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 0 THEN
        SELECT COUNT(*) INTO v_existing_skill_count
        FROM public.skills
        WHERE id = ANY(p_skill_ids);

        IF v_existing_skill_count != array_length(p_skill_ids, 1) THEN
            RAISE EXCEPTION 'One or more selected skills do not exist';
        END IF;
    END IF;

    v_clean_display_name := COALESCE(NULLIF(trim(p_display_name), ''), v_clean_username);

    -- 1. Atomically Update Profile
    INSERT INTO public.profiles (
        id, 
        username, 
        display_name, 
        fitness_goal, 
        fitness_experience, 
        training_location, 
        available_daily_time, 
        onboarding_status, 
        onboarding_completed_at, 
        updated_at
    )
    VALUES (
        v_user_id, 
        v_clean_username, 
        v_clean_display_name, 
        p_fitness_goal, 
        p_fitness_experience, 
        p_training_location, 
        p_available_daily_time, 
        'COMPLETED', 
        now(), 
        now()
    )
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        fitness_goal = EXCLUDED.fitness_goal,
        fitness_experience = EXCLUDED.fitness_experience,
        training_location = EXCLUDED.training_location,
        available_daily_time = EXCLUDED.available_daily_time,
        onboarding_status = 'COMPLETED',
        onboarding_completed_at = COALESCE(public.profiles.onboarding_completed_at, now()),
        updated_at = now();

    -- 2. Atomically Update Avatar Config
    INSERT INTO public.avatar_configs (id, base_model, updated_at)
    VALUES (v_user_id, p_gender, now())
    ON CONFLICT (id) DO UPDATE
    SET base_model = EXCLUDED.base_model,
        updated_at = now();

    -- 3. Atomically Insert Selected Skills
    IF p_skill_ids IS NOT NULL THEN
        FOREACH v_skill_id IN ARRAY p_skill_ids
        LOOP
            INSERT INTO public.user_skills (user_id, skill_id, current_xp, current_level, started_at, last_activity_at)
            VALUES (v_user_id, v_skill_id, 0, 1, now(), now())
            ON CONFLICT DO NOTHING;
        END LOOP;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Onboarding completed successfully',
        'username', v_clean_username,
        'onboarding_status', 'COMPLETED'
    );
END;
$function$;

-- 5. FUNCTION PRIVILEGE REVOCATIONS & RESTRICTIONS

-- Revoke grant_xp from public, anon, AND authenticated across all overloads (strictly internal to DEFINER functions)
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS func_sig FROM pg_proc WHERE proname = 'grant_xp' AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.func_sig);
    END LOOP;
END;
$$;

-- Revoke dev_reset_onboarding from ALL roles across all overloads
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS func_sig FROM pg_proc WHERE proname = 'dev_reset_onboarding' AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated', r.func_sig);
    END LOOP;
END;
$$;

-- 5. FUNCTION PRIVILEGE REVOCATIONS & RESTRICTIONS

-- Revoke EXECUTE on all existing functions in public schema from PUBLIC and anon
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;

-- Grant EXECUTE to authenticated on all functions in schema public
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Strictly isolate grant_xp and dev_reset_onboarding: revoke from authenticated as well
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS func_sig FROM pg_proc WHERE proname = 'grant_xp' AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.func_sig);
    END LOOP;
    FOR r IN SELECT oid::regprocedure AS func_sig FROM pg_proc WHERE proname = 'dev_reset_onboarding' AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.func_sig);
    END LOOP;
END;
$$;

-- Ensure future functions created in public schema revoke EXECUTE from anon and PUBLIC by default
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;
