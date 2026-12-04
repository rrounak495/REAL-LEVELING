-- ============================================================================
-- ROLLBACK SCRIPT: Progressive 30-Day Challenges System
-- Target Supabase Project: xshqlmiavazspsxmjsvk
-- Fully restores all previous RPCs, drops triggers, and removes new challenge tables
-- ============================================================================

-- 1. Drop trigger on auth.users and its function
DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;
DROP FUNCTION IF EXISTS public.handle_auth_user_deleted();

-- 2. Drop new RPCs
DROP FUNCTION IF EXISTS public.change_challenge_tier(UUID, TEXT);
DROP FUNCTION IF EXISTS public.get_or_create_user_challenge_state(UUID, TEXT);

-- 3. Drop challenge tables
DROP TABLE IF EXISTS public.user_challenge_state CASCADE;
DROP TABLE IF EXISTS public.challenge_mission_catalog CASCADE;

-- 4. Restore previous generate_daily_missions (RETURNS VOID)
DROP FUNCTION IF EXISTS public.generate_daily_missions(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.generate_daily_missions(
    p_user_id uuid, 
    p_experience_level text DEFAULT 'BEGINNER'::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
    v_count INT;
    v_gym_metadata JSONB;
BEGIN
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz 
    FROM public.profiles 
    WHERE id = p_user_id;

    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;

    v_today := (now() AT TIME ZONE v_profile_tz)::DATE;

    SELECT count(*) INTO v_count
    FROM public.user_missions
    WHERE user_id = p_user_id 
      AND mission_type = 'system'
      AND (created_at AT TIME ZONE v_profile_tz)::DATE = v_today;

    IF v_count >= 4 THEN
        RETURN;
    END IF;

    IF p_experience_level ILIKE 'advanced' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "40 reps", "xp": 10}, {"name": "Sit-ups", "reps": "50 reps", "xp": 10}, {"name": "Squats", "reps": "50 reps", "xp": 10}]}'::jsonb;
    ELSIF p_experience_level ILIKE 'intermediate' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "20 reps", "xp": 10}, {"name": "Sit-ups", "reps": "25 reps", "xp": 10}, {"name": "Squats", "reps": "30 reps", "xp": 10}]}'::jsonb;
    ELSE
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "10 reps", "xp": 10}, {"name": "Sit-ups", "reps": "10 reps", "xp": 10}, {"name": "Squats", "reps": "20 reps", "xp": 10}]}'::jsonb;
    END IF;

    INSERT INTO public.user_missions (
        user_id, title, description, category, mission_type, difficulty, rarity, xp_reward, coin_reward, required_count, current_progress, is_completed, expires_at, metadata, created_at
    ) VALUES 
    (
        p_user_id, 'Daily Workout', 'Complete your daily workout session.', 'FITNESS', 'system', 'Hard', 'common', 30, 15, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        v_gym_metadata,
        now()
    ),
    (
        p_user_id, 'Deep Work', 'Focus on your most important cognitive task for 60 minutes.', 'WORK', 'system', 'Challenging', 'common', 26, 12, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    ),
    (
        p_user_id, 'Hydration', 'Drink 3 liters of water throughout the day.', 'HEALTH', 'system', 'Moderate', 'common', 24, 10, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    ),
    (
        p_user_id, 'Mindful Recovery', 'Perform 15 minutes of guided mindfulness or mobility recovery.', 'RECOVERY', 'system', 'Easy', 'common', 20, 8, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    );
END;
$function$;

-- 5. Restore previous complete_mission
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
    v_unlocked_achievements JSON := '[]'::json;
    v_streak INT;
    v_is_new_day BOOLEAN;
    v_extracted_reps INT;
    v_profile_tz TEXT;
    v_daily_date DATE;
    v_occurrence_key TEXT;
    v_source TEXT;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized: Caller cannot complete mission for another user'; 
    END IF;

    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

    SELECT * INTO v_mission
    FROM public.user_missions
    WHERE id = p_mission_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Mission not found');
    END IF;

    IF v_mission.is_completed THEN
        RETURN jsonb_build_object('success', true, 'message', 'Already completed', 'already_processed', true);
    END IF;

    UPDATE public.user_missions
    SET is_completed = true,
        current_progress = required_count,
        updated_at = now()
    WHERE id = p_mission_id;

    IF p_proof_type IS NOT NULL THEN
        INSERT INTO public.mission_proofs (user_id, mission_id, proof_type, proof_url, proof_text)
        VALUES (p_user_id, p_mission_id, p_proof_type, p_proof_url, p_proof_text);
    END IF;

    v_extracted_reps := COALESCE((substring(v_mission.title from '([0-9]+)'))::integer, v_mission.required_count);
    IF v_extracted_reps IS NULL OR v_extracted_reps <= 0 THEN
        v_extracted_reps := v_mission.required_count;
    END IF;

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

    PERFORM public.add_daily_progress(p_user_id, 10);

    v_streak_result := public.record_daily_activity(p_user_id);
    v_streak := (v_streak_result->>'current_streak')::int;
    v_is_new_day := (v_streak_result->>'is_new_day')::boolean;

    IF v_mission.mission_type = 'personal' THEN
        v_source := 'personal_task';
        v_occurrence_key := 'task_' || p_mission_id::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

    v_mission_result := public.grant_xp(
        p_user_id, 
        v_mission.xp_reward, 
        'xp', 
        v_source, 
        p_mission_id, 
        v_occurrence_key,
        v_mission.title,
        COALESCE(v_mission.coin_reward, 5),
        0
    );

    SELECT COALESCE(json_agg(row_to_json(ach)), '[]'::json) INTO v_unlocked_achievements
    FROM public.evaluate_achievements(p_user_id) ach;

    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'base_xp_awarded', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'requested_xp', COALESCE((v_mission_result->>'requested_xp')::int, 0),
        'base_coins_awarded', COALESCE((v_mission_result->>'coins_granted')::int, 0),
        'streak_data', v_streak_result,
        'streak_awarded', false,
        'streak_bonus_xp', 0,
        'perfect_day_awarded', false,
        'perfect_day_bonus_xp', 0,
        'perfect_day_bonus_gems', 0,
        'unlocked_achievements', v_unlocked_achievements,
        'total_xp_gained', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'total_coins_gained', COALESCE((v_mission_result->>'coins_granted')::int, 0),
        'total_gems_gained', 0,
        'leveled_up', COALESCE((v_mission_result->>'leveled_up')::boolean, false),
        'new_level', COALESCE((v_mission_result->>'current_level')::int, v_progression.current_level),
        'total_xp', v_progression.total_xp,
        'current_coins', v_progression.coins,
        'current_gems', v_progression.gems,
        'daily_xp_awarded', COALESCE((v_mission_result->>'daily_xp_awarded')::int, 0),
        'capped', COALESCE((v_mission_result->>'capped')::boolean, false)
    );
END;
$function$;

-- 6. Restore previous complete_onboarding (9-arg and 8-arg)
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text, 
    p_display_name text, 
    p_fitness_goal text, 
    p_fitness_experience text, 
    p_training_location text, 
    p_available_daily_time integer, 
    p_gender text, 
    p_skill_ids uuid[], 
    p_selected_goals text[] DEFAULT NULL::text[]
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
    v_goal TEXT;
    v_primary_fitness_goal TEXT;
    v_final_selected_goals TEXT[];
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: User is not authenticated';
    END IF;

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

    IF p_selected_goals IS NOT NULL AND array_length(p_selected_goals, 1) > 0 THEN
        IF array_length(p_selected_goals, 1) < 2 OR array_length(p_selected_goals, 1) > 3 THEN
            RAISE EXCEPTION 'Must select between 2 and 3 goals';
        END IF;

        FOREACH v_goal IN ARRAY p_selected_goals
        LOOP
            IF v_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
                RAISE EXCEPTION 'Invalid goal selection: %', v_goal;
            END IF;
        END LOOP;

        v_final_selected_goals := p_selected_goals;

        SELECT g INTO v_primary_fitness_goal
        FROM unnest(p_selected_goals) AS g
        WHERE g IN ('weight_loss', 'muscle_gain', 'general_fitness')
        LIMIT 1;

        IF v_primary_fitness_goal IS NULL THEN
            v_primary_fitness_goal := 'general_fitness';
        END IF;
    ELSE
        IF p_fitness_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
            RAISE EXCEPTION 'Invalid fitness goal: %', p_fitness_goal;
        END IF;
        v_final_selected_goals := ARRAY[p_fitness_goal];
        v_primary_fitness_goal := CASE WHEN p_fitness_goal = 'deep_work' THEN 'general_fitness' ELSE p_fitness_goal END;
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

    INSERT INTO public.profiles (
        id, username, display_name, fitness_goal, selected_goals,
        fitness_experience, training_location, available_daily_time, 
        onboarding_status, onboarding_completed_at, updated_at
    )
    VALUES (
        v_user_id, v_clean_username, v_clean_display_name, v_primary_fitness_goal, v_final_selected_goals,
        p_fitness_experience, p_training_location, p_available_daily_time, 
        'COMPLETED', now(), now()
    )
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        fitness_goal = EXCLUDED.fitness_goal,
        selected_goals = EXCLUDED.selected_goals,
        fitness_experience = EXCLUDED.fitness_experience,
        training_location = EXCLUDED.training_location,
        available_daily_time = EXCLUDED.available_daily_time,
        onboarding_status = 'COMPLETED',
        onboarding_completed_at = COALESCE(public.profiles.onboarding_completed_at, now()),
        updated_at = now();

    INSERT INTO public.avatar_configs (id, base_model, updated_at)
    VALUES (v_user_id, p_gender, now())
    ON CONFLICT (id) DO UPDATE
    SET base_model = EXCLUDED.base_model,
        updated_at = now();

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
BEGIN
    RETURN public.complete_onboarding(
        p_username,
        p_display_name,
        p_fitness_goal,
        p_fitness_experience,
        p_training_location,
        p_available_daily_time,
        p_gender,
        p_skill_ids,
        NULL::text[]
    );
END;
$function$;

-- Grant execute permissions to restored functions
GRANT EXECUTE ON FUNCTION public.generate_daily_missions(UUID, TEXT) TO authenticated, service_role, anon;
GRANT EXECUTE ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) TO authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) TO authenticated, service_role, supabase_auth_admin;
