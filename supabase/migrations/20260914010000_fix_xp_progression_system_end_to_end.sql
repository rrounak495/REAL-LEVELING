-- 20260914010000_fix_xp_progression_system_end_to_end.sql
-- Unified Authoritative XP & Level Progression System

-- 1. Ensure description column exists on rewards_history
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS description TEXT;

-- 2. Drop the old conflicting 6-argument overload of grant_xp
DROP FUNCTION IF EXISTS public.grant_xp(uuid, integer, text, text, uuid, text);

-- 3. Unified, Authoritative grant_xp Function
CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id UUID,
    p_amount INT,
    p_reward_type TEXT DEFAULT 'xp',
    p_source TEXT DEFAULT 'system',
    p_source_id UUID DEFAULT NULL,
    p_occurrence_key TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_coins INT DEFAULT 0,
    p_gems INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_progression public.user_progression%ROWTYPE;
    v_mission public.user_missions%ROWTYPE;
    v_achievement public.achievements%ROWTYPE;
    v_old_level INT;
    v_new_level INT;
    v_leveled_up BOOLEAN := false;
    v_expected_xp INT := COALESCE(p_amount, 0);
    v_coins INT := COALESCE(p_coins, 0);
    v_gems INT := COALESCE(p_gems, 0);
    v_desc TEXT := p_description;
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    -- Strict Server-Side XP Verification
    IF p_source IN ('mission', 'personal_task') THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                IF NOT v_mission.is_completed THEN RAISE EXCEPTION 'Mission must be completed to claim XP'; END IF;
                v_expected_xp := COALESCE(v_mission.xp_reward, v_expected_xp);
                v_coins := COALESCE(v_mission.coin_reward, v_coins);
                IF v_desc IS NULL THEN
                    v_desc := v_mission.title;
                END IF;
            END IF;
        END IF;
    ELSIF p_source = 'achievement' THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_achievement FROM public.achievements WHERE id = p_source_id;
            IF FOUND THEN
                v_expected_xp := COALESCE(v_achievement.xp_reward, v_expected_xp);
                v_coins := COALESCE(v_achievement.coin_reward, v_coins);
                v_gems := COALESCE(v_achievement.gem_reward, v_gems);
                IF v_desc IS NULL THEN
                    v_desc := v_achievement.name;
                END IF;
            END IF;
        END IF;
    ELSIF p_source = 'streak' THEN
        v_expected_xp := 500;
        v_coins := 100;
        IF v_desc IS NULL THEN v_desc := 'Streak Milestone Bonus'; END IF;
    ELSIF p_source = 'daily_completion' THEN
        v_expected_xp := 300;
        v_coins := 50;
        v_gems := 10;
        IF v_desc IS NULL THEN v_desc := 'Daily Objectives Cleared'; END IF;
    END IF;

    -- Idempotency check via rewards_history unique constraint
    IF p_occurrence_key IS NOT NULL THEN
        BEGIN
            INSERT INTO public.rewards_history (user_id, reward_type, source, source_id, occurrence_key, xp, coins, gems, description)
            VALUES (p_user_id, p_reward_type, p_source, p_source_id, p_occurrence_key, v_expected_xp, v_coins, v_gems, v_desc);
        EXCEPTION WHEN unique_violation THEN
            RETURN jsonb_build_object('success', false, 'reason', 'Already claimed');
        END;
    END IF;

    -- Lock progression row
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Progression not found'; END IF;

    v_old_level := COALESCE(v_progression.current_level, 1);

    -- Update XP, coins, and gems securely in user_progression
    UPDATE public.user_progression
    SET total_xp = total_xp + v_expected_xp,
        coins = coins + v_coins,
        gems = gems + v_gems,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    -- Ensure user_stats row exists and update cumulative counters
    INSERT INTO public.user_stats (user_id, total_xp_earned, total_coins_earned, total_gems_earned)
    VALUES (p_user_id, v_expected_xp, v_coins, v_gems)
    ON CONFLICT (user_id) DO UPDATE
    SET total_xp_earned = COALESCE(public.user_stats.total_xp_earned, 0) + v_expected_xp,
        total_coins_earned = COALESCE(public.user_stats.total_coins_earned, 0) + v_coins,
        total_gems_earned = COALESCE(public.user_stats.total_gems_earned, 0) + v_gems,
        updated_at = now();

    -- Deterministic Level Calculation from progression_levels
    SELECT COALESCE(level, 1) INTO v_new_level
    FROM public.progression_levels
    WHERE required_total_xp <= v_progression.total_xp
    ORDER BY level DESC
    LIMIT 1;

    v_new_level := COALESCE(v_new_level, 1);

    IF v_new_level > v_old_level THEN
        UPDATE public.user_progression SET current_level = v_new_level WHERE id = p_user_id;
        v_leveled_up := true;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_expected_xp,
        'coins_granted', v_coins,
        'gems_granted', v_gems,
        'old_level', v_old_level,
        'current_level', v_new_level,
        'leveled_up', v_leveled_up,
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_gems', v_progression.gems
    );
END;
$$;

-- 4. Authoritative evaluate_achievements Function
CREATE OR REPLACE FUNCTION public.evaluate_achievements(p_user_id UUID)
RETURNS TABLE(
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

    SELECT * INTO v_stats FROM public.user_stats s WHERE s.user_id = p_user_id;
    SELECT * INTO v_progression FROM public.user_progression p WHERE p.id = p_user_id;

    CREATE TEMP TABLE tmp_unlocked (
        ach_id UUID, ach_name TEXT, ach_desc TEXT, ach_req_type TEXT, ach_req_val INT,
        ach_xp INT, ach_coins INT, ach_gems INT, ach_badge UUID, ach_title UUID, ach_created TIMESTAMPTZ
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

            -- Award actual XP, Coins, and Gems and log into rewards_history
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
            
            -- Grant linked Title Item automatically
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
$$;

-- 5. Enhanced complete_mission RPC with Atomic Achievements & Full Progression Payload
CREATE OR REPLACE FUNCTION public.complete_mission(
    p_user_id UUID,
    p_mission_id UUID,
    p_proof_type TEXT DEFAULT NULL,
    p_proof_url TEXT DEFAULT NULL,
    p_proof_text TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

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

    -- Extract number from title if present (e.g. "Complete 20 push-ups" -> 20)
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

    -- 1. Grant Base XP & Coins authoritatively
    v_mission_result := public.grant_xp(
        p_user_id, 
        COALESCE(v_mission.xp_reward, 0), 
        'xp', 
        CASE WHEN v_mission.mission_type = 'personal' THEN 'personal_task' ELSE 'mission' END, 
        p_mission_id, 
        p_mission_id::text,
        v_mission.title,
        COALESCE(v_mission.coin_reward, 0),
        0
    );

    IF (v_mission_result->>'success')::boolean THEN
        v_total_xp := v_total_xp + COALESCE(v_mission.xp_reward, 0);
        v_total_coins := v_total_coins + COALESCE(v_mission.coin_reward, 0);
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

    -- Fetch Final Authoritative Progression State
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'base_xp_awarded', v_mission.xp_reward,
        'base_coins_awarded', v_mission.coin_reward,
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
$$;
