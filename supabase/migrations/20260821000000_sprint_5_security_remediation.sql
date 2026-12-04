-- 20260821000000_sprint_5_security_remediation.sql

-- 1. Secure complete_mission RPC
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

    -- Update daily progress score (adds 10 points for standard mission)
    PERFORM public.add_daily_progress(p_user_id, 10);

    -- Securely invoke streak calculation
    v_streak_result := public.record_daily_activity(p_user_id);

    RETURN jsonb_build_object(
        'success', true,
        'streak_data', v_streak_result
    );
END;
$$;

-- 2. Secure grant_xp RPC
DROP FUNCTION IF EXISTS public.grant_xp;
CREATE OR REPLACE FUNCTION public.grant_xp(
  p_user_id UUID, 
  p_amount INT, 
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
  v_mission public.user_missions%ROWTYPE;
  v_streak INT;
  v_score INT;
BEGIN
  IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  -- ENFORCE STRICT SERVER-SIDE CALCULATION
  IF p_source = 'mission' OR p_source = 'personal_task' THEN
      SELECT * INTO v_mission
      FROM public.user_missions 
      WHERE id = p_source_id AND user_id = p_user_id;
      
      IF NOT FOUND THEN RAISE EXCEPTION 'Mission not found'; END IF;
      IF NOT v_mission.is_completed THEN RAISE EXCEPTION 'Mission must be completed to claim XP'; END IF;

      v_expected_xp := v_mission.xp_reward;
      v_expected_coins := v_mission.coin_reward;
  ELSIF p_source = 'achievement' THEN
      SELECT xp_reward, coin_reward INTO v_expected_xp, v_expected_coins
      FROM public.achievements 
      WHERE id = p_source_id;
      
      IF v_expected_xp IS NULL THEN RAISE EXCEPTION 'Achievement not found'; END IF;
  ELSIF p_source = 'streak' THEN
      -- SECURE SERVER VALIDATION
      SELECT current_streak INTO v_streak FROM public.user_stats WHERE user_id = p_user_id;
      IF v_streak IS NULL OR v_streak < 7 OR v_streak % 7 != 0 THEN
          RAISE EXCEPTION 'Unauthorized: Invalid streak milestone';
      END IF;
      
      -- Override occurrence_key to prevent double-claiming
      p_occurrence_key := 'streak_' || v_streak;

      v_expected_xp := 500; 
      v_expected_coins := 100;
  ELSIF p_source = 'daily_completion' THEN
      -- SECURE SERVER VALIDATION
      SELECT daily_progress_score INTO v_score FROM public.system_user_state WHERE user_id = p_user_id;
      IF v_score IS NULL OR v_score < 100 THEN
          RAISE EXCEPTION 'Unauthorized: Daily progress not complete';
      END IF;

      -- Override occurrence_key to prevent multiple claims per day
      -- We use UTC date to ensure server-side uniqueness per day
      p_occurrence_key := 'perfect_day_' || (NOW() AT TIME ZONE 'UTC')::DATE::TEXT;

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
      -- Already processed for this occurrence_key.
      SELECT * INTO v_progression FROM public.user_progression WHERE user_id = p_user_id;
      RETURN jsonb_build_object(
        'success', true, 
        'reason', 'already_processed', 
        'total_xp', v_progression.total_xp, 
        'current_level', v_progression.current_level
      );
  END;

  -- 2. Update Progression (XP)
  SELECT * INTO v_progression 
  FROM public.user_progression 
  WHERE user_id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
      RAISE EXCEPTION 'User progression not found';
  END IF;

  v_old_level := v_progression.current_level;
  v_progression.total_xp := v_progression.total_xp + v_expected_xp;
  
  v_new_level := GREATEST(1, FLOOR(POWER(v_progression.total_xp::float / 100.0, 2.0/3.0))::INT);
  v_progression.current_level := v_new_level;

  UPDATE public.user_progression
  SET total_xp = v_progression.total_xp,
      current_level = v_progression.current_level,
      updated_at = now()
  WHERE user_id = p_user_id;

  -- 3. Update Economy (Coins / Gems) if applicable
  IF v_expected_coins > 0 OR v_expected_gems > 0 THEN
      UPDATE public.user_inventory
      SET coins = coins + v_expected_coins,
          gems = gems + v_expected_gems,
          updated_at = now()
      WHERE user_id = p_user_id;
  END IF;

  -- 4. Sync XP/Coins earned into stats for achievements
  UPDATE public.user_stats
  SET total_xp_earned = total_xp_earned + v_expected_xp,
      total_coins_earned = total_coins_earned + v_expected_coins
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
      'success', true,
      'total_xp', v_progression.total_xp,
      'current_level', v_progression.current_level,
      'leveled_up', v_new_level > v_old_level
  );
END;
$$;
