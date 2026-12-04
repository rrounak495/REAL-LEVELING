-- 20260823000000_sprint_8_security_remediation.sql
-- Priority Security Remediation

-- 1. Revoke UPDATE/INSERT from authenticated users on user_missions
DROP POLICY IF EXISTS "Users can update their own missions" ON public.user_missions;

DROP POLICY IF EXISTS "Users can insert their own missions" ON public.user_missions;
CREATE POLICY "Users can insert personal missions"
    ON public.user_missions
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id AND mission_type = 'personal');

-- 2. Secure complete_mission RPC
DROP FUNCTION IF EXISTS public.complete_mission;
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
    v_streak_result JSONB;
    v_mission_result JSONB;
    v_streak_bonus_result JSONB;
    v_daily_bonus_result JSONB;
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

    -- Update mission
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

    -- Securely update fitness stats
    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1,
        total_pushups = total_pushups + (CASE WHEN v_mission.title ILIKE '%push-up%' THEN v_mission.required_count ELSE 0 END),
        total_squats = total_squats + (CASE WHEN v_mission.title ILIKE '%squat%' THEN v_mission.required_count ELSE 0 END),
        total_running_distance = total_running_distance + (CASE WHEN v_mission.title ILIKE '%run%' THEN v_mission.required_count ELSE 0 END),
        total_water_intake = total_water_intake + (CASE WHEN v_mission.title ILIKE '%water%' THEN v_mission.required_count ELSE 0 END),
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

    -- 1. Grant Base XP & Coins
    v_mission_result := public.grant_xp(
        p_user_id, 
        0, 
        'xp', 
        CASE WHEN v_mission.mission_type = 'personal' THEN 'personal_task' ELSE 'mission' END, 
        p_mission_id, 
        p_mission_id::text
    );

    IF (v_mission_result->>'success')::boolean THEN
        v_total_xp := v_total_xp + v_mission.xp_reward;
        v_total_coins := v_total_coins + v_mission.coin_reward;
        IF (v_mission_result->>'leveled_up')::boolean THEN v_leveled_up := true; END IF;
        v_final_level := (v_mission_result->>'current_level')::int;
    END IF;

    -- 2. Process Streak
    IF v_is_new_day AND v_streak > 1 AND v_streak % 7 = 0 THEN
        v_streak_bonus_result := public.grant_xp(
            p_user_id, 0, 'xp', 'streak', p_mission_id, 'streak_' || v_streak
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
            p_user_id, 0, 'xp', 'daily_completion', p_user_id, 'perfect_day_' || (NOW() AT TIME ZONE 'UTC')::DATE::TEXT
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
        'current_level', v_final_level
    );
END;
$$;

-- 4. Add mark_guide_completed RPC
CREATE OR REPLACE FUNCTION public.mark_guide_completed(p_guide_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO public.first_use_guides (user_id, guide_id)
    VALUES (auth.uid(), p_guide_id)
    ON CONFLICT (user_id, guide_id) DO NOTHING;
END;
$$;
