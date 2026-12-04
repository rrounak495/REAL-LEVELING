-- 20260929235900_add_selected_goals_to_profiles.sql
-- Add selected_goals array to profiles and update complete_onboarding RPC to support multi-select (min 2, max 3) goals including Deep Work.

-- 1. Add selected_goals column to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS selected_goals TEXT[] DEFAULT '{}'::TEXT[];

-- 2. Update complete_onboarding RPC to support p_selected_goals
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text,
    p_display_name text,
    p_fitness_goal text,
    p_fitness_experience text,
    p_training_location text,
    p_available_daily_time integer,
    p_gender text,
    p_skill_ids uuid[],
    p_selected_goals text[] DEFAULT NULL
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

    -- Validate fitness attributes and multi-goals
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

        -- Determine primary fitness goal for backwards compatibility with single-value queries
        SELECT g INTO v_primary_fitness_goal
        FROM unnest(p_selected_goals) AS g
        WHERE g IN ('weight_loss', 'muscle_gain', 'general_fitness')
        LIMIT 1;

        IF v_primary_fitness_goal IS NULL THEN
            v_primary_fitness_goal := 'general_fitness';
        END IF;
    ELSE
        -- Legacy single-goal fallback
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
        selected_goals,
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
        v_primary_fitness_goal,
        v_final_selected_goals,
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
        selected_goals = EXCLUDED.selected_goals,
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

-- 3. Overloaded 8-argument wrapper for backwards compatibility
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

-- 4. Grant execute permissions
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) TO authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) TO authenticated, service_role, supabase_auth_admin;
