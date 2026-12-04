-- ============================================================================
-- Migration: 20261021180000_fix_daily_compulsory_mission_unlock_logic.sql
-- Real Leveling: Strict Sequential Daily Compulsory Mission Unlock & Persistence
-- 
-- Rules Enforced:
-- 1. Exactly 4 compulsory missions per challenge day (Fitness, Hydration, Deep Work, Mindfulness & Recovery).
-- 2. Incomplete days NEVER advance to the next challenge day, even if multiple calendar days pass.
-- 3. Completed missions within an incomplete day remain visible and marked completed.
-- 4. When all 4 missions are completed, mark day completed; keep completed missions visible.
-- 5. Next challenge day (Day N + 1) unlocks at local midnight (00:00) in user's profile timezone.
-- 6. No premature or duplicate missions generated on login/refresh.
-- 7. Secure authorization: strict role gating against anon bypass, safe text comparison for metadata.
-- ============================================================================

-- 1. DROP AND RECREATE generate_daily_missions
DROP FUNCTION IF EXISTS public.generate_daily_missions(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.generate_daily_missions(
    p_user_id UUID,
    p_experience_level TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
    v_state public.user_challenge_state%ROWTYPE;
    v_tier TEXT;
    v_completed_count INT;
    v_total_system_count INT;
    v_last_completed_date DATE;
    v_rec RECORD;
    v_generated_count INT := 0;
    v_should_advance BOOLEAN := false;
BEGIN
    -- Strict authorization check: anon callers rejected; authenticated callers can only operate on their own user_id
    IF (auth.jwt()->>'role') = 'anon' OR (auth.role() = 'authenticated' AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot access challenge missions for another user';
    END IF;

    -- 1. Resolve user timezone safely (fallback to UTC on invalid or missing value)
    BEGIN
        SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz 
        FROM public.profiles 
        WHERE id = p_user_id;
        
        IF v_profile_tz IS NULL OR v_profile_tz = '' THEN 
            v_profile_tz := 'UTC'; 
        END IF;

        -- Test validity of timezone string
        v_today := (now() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN OTHERS THEN
        v_profile_tz := 'UTC';
        v_today := (now() AT TIME ZONE 'UTC')::DATE;
    END;

    -- 2. Ensure challenge state exists and take exclusive row lock
    PERFORM public.get_or_create_user_challenge_state(p_user_id, p_experience_level);

    SELECT * INTO v_state 
    FROM public.user_challenge_state 
    WHERE user_id = p_user_id 
    FOR UPDATE;

    IF v_state.user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Failed to retrieve challenge state');
    END IF;

    v_tier := v_state.tier;

    -- 3. Count distinct system mission categories and distinct completed categories for active day & cycle
    -- Uses safe text comparison to avoid runtime SQL casting exceptions
    SELECT 
        COUNT(DISTINCT category),
        COUNT(DISTINCT category) FILTER (WHERE is_completed = true)
    INTO v_total_system_count, v_completed_count
    FROM public.user_missions
    WHERE user_id = p_user_id
      AND mission_type = 'system'
      AND (metadata->>'day') = v_state.current_day::text
      AND (metadata->>'cycle') = v_state.current_cycle::text;

    -- 4. Case 1: All 4 compulsory missions are completed
    IF v_total_system_count >= 4 AND v_completed_count >= 4 THEN
        IF v_state.day_status != 'completed' OR v_state.last_completed_at IS NULL THEN
            UPDATE public.user_challenge_state
            SET day_status = 'completed',
                last_completed_at = COALESCE(last_completed_at, now()),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        END IF;

        IF v_state.last_completed_at IS NOT NULL THEN
            v_last_completed_date := (v_state.last_completed_at AT TIME ZONE v_profile_tz)::DATE;
        ELSE
            v_last_completed_date := v_today;
        END IF;

        -- Has a new local calendar day started since completion? (Local midnight unlock)
        IF v_today > v_last_completed_date THEN
            v_should_advance := true;
        ELSE
            -- Still on the same calendar day: keep missions visible with completed state
            RETURN jsonb_build_object(
                'success', true,
                'status', 'day_already_completed',
                'current_day', v_state.current_day,
                'current_cycle', v_state.current_cycle,
                'tier', v_tier,
                'completed_count', 4,
                'message', 'All missions for today completed. Next day activates at local midnight.'
            );
        END IF;
    END IF;

    -- 5. Advance to next challenge day if eligible (all 4 completed AND local midnight reached)
    IF v_should_advance THEN
        IF v_state.current_day < 30 THEN
            UPDATE public.user_challenge_state
            SET current_day = current_day + 1,
                day_status = 'in_progress',
                last_completed_at = NULL,
                current_day_started_at = now(),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        ELSE
            -- Day 30 completed: cycle completion, loop back to Day 1 on next cycle
            UPDATE public.user_challenge_state
            SET current_cycle = current_cycle + 1,
                current_day = 1,
                day_status = 'in_progress',
                last_completed_at = NULL,
                cycle_completed_at = now(),
                cycle_started_at = now(),
                current_day_started_at = now(),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        END IF;

        -- Archive previous active system missions from earlier days/cycles
        UPDATE public.user_missions
        SET expires_at = now()
        WHERE user_id = p_user_id
          AND mission_type = 'system'
          AND (
            (metadata->>'cycle') != v_state.current_cycle::text
            OR (metadata->>'day') != v_state.current_day::text
          );

        v_total_system_count := 0;
    END IF;

    -- 6. Case 2: Incomplete day carrying forward (1, 2, or 3 missions completed)
    -- NEVER advance day. All existing missions remain untouched with their current completion state.
    IF v_total_system_count >= 4 THEN
        RETURN jsonb_build_object(
            'success', true,
            'status', 'active',
            'current_day', v_state.current_day,
            'current_cycle', v_state.current_cycle,
            'tier', v_tier,
            'completed_count', v_completed_count,
            'remaining_count', 4 - v_completed_count
        );
    END IF;

    -- 7. Case 3: Need to generate missions for current_day from PDF catalog
    FOR v_rec IN 
        SELECT * 
        FROM public.challenge_mission_catalog
        WHERE tier = v_tier AND day_number = v_state.current_day
        ORDER BY sort_order ASC
    LOOP
        -- Idempotent insert: only insert if not already present for this user, cycle, day, and category
        IF NOT EXISTS (
            SELECT 1 FROM public.user_missions
            WHERE user_id = p_user_id
              AND mission_type = 'system'
              AND (metadata->>'day') = v_state.current_day::text
              AND (metadata->>'cycle') = v_state.current_cycle::text
              AND category = v_rec.category
        ) THEN
            INSERT INTO public.user_missions (
                user_id,
                title,
                description,
                category,
                mission_type,
                difficulty,
                rarity,
                xp_reward,
                coin_reward,
                required_count,
                current_progress,
                is_completed,
                is_claimed,
                expires_at,
                metadata,
                created_at,
                updated_at
            ) VALUES (
                p_user_id,
                v_rec.title,
                v_rec.description,
                v_rec.category,
                'system',
                CASE v_tier 
                    WHEN 'beginner' THEN 'Easy' 
                    WHEN 'intermediate' THEN 'Normal' 
                    ELSE 'Hard' 
                END,
                'common',
                v_rec.xp_reward,
                v_rec.coin_reward,
                1,
                0,
                false,
                false,
                ((v_today + INTERVAL '30 days')::TIMESTAMP AT TIME ZONE v_profile_tz),
                jsonb_build_object(
                    'tier', v_tier,
                    'day', v_state.current_day,
                    'cycle', v_state.current_cycle,
                    'is_checkpoint', v_rec.is_checkpoint,
                    'category_label', v_rec.category_label,
                    'catalog_id', v_rec.id,
                    'sort_order', v_rec.sort_order
                ),
                now(),
                now()
            );
            v_generated_count := v_generated_count + 1;
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'status', 'generated',
        'current_day', v_state.current_day,
        'current_cycle', v_state.current_cycle,
        'tier', v_tier,
        'generated_count', v_generated_count
    );
END;
$$;


-- 2. CREATE AUTHORITATIVE RPC TO FETCH ACTIVE DAILY CHALLENGE MISSIONS
-- Returns exactly the 4 compulsory missions for the active challenge day in strict order
CREATE OR REPLACE FUNCTION public.get_daily_challenge_missions(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_state public.user_challenge_state%ROWTYPE;
    v_missions JSONB;
BEGIN
    -- Strict authorization check: anon callers rejected; authenticated callers can only query own user_id
    IF (auth.jwt()->>'role') = 'anon' OR (auth.role() = 'authenticated' AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot view challenge missions for another user';
    END IF;

    -- Ensure daily missions are initialized/checked (and advanced if midnight passed after 4/4 completion)
    PERFORM public.generate_daily_missions(p_user_id);

    SELECT * INTO v_state 
    FROM public.user_challenge_state 
    WHERE user_id = p_user_id;

    IF v_state.user_id IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

    -- Deduplicate by category (preferring completed missions) and order strictly:
    -- 1. FITNESS, 2. HYDRATION, 3. DEEP_WORK, 4. MINDFULNESS
    WITH ranked_missions AS (
        SELECT 
            m.*,
            ROW_NUMBER() OVER (
                PARTITION BY m.category 
                ORDER BY m.is_completed DESC, m.created_at DESC
            ) as rn,
            CASE m.category
                WHEN 'FITNESS' THEN 1
                WHEN 'HYDRATION' THEN 2
                WHEN 'DEEP_WORK' THEN 3
                WHEN 'MINDFULNESS' THEN 4
                ELSE 5
            END as cat_order
        FROM public.user_missions m
        WHERE m.user_id = p_user_id
          AND m.mission_type = 'system'
          AND (m.metadata->>'day') = v_state.current_day::text
          AND (m.metadata->>'cycle') = v_state.current_cycle::text
    )
    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', id,
                'user_id', user_id,
                'title', title,
                'description', description,
                'category', category,
                'mission_type', mission_type,
                'difficulty', difficulty,
                'rarity', rarity,
                'xp_reward', xp_reward,
                'coin_reward', coin_reward,
                'required_count', required_count,
                'current_progress', current_progress,
                'is_completed', is_completed,
                'is_claimed', is_claimed,
                'expires_at', expires_at,
                'metadata', metadata,
                'created_at', created_at,
                'updated_at', updated_at
            )
            ORDER BY cat_order ASC
        ),
        '[]'::jsonb
    ) INTO v_missions
    FROM ranked_missions
    WHERE rn = 1;

    RETURN v_missions;
END;
$$;


-- 3. UPDATE complete_mission TO PRESERVE STRICT 4-MISSION COMPLETION LOGIC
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
AS $$
DECLARE
    v_mission public.user_missions%ROWTYPE;
    v_progression public.user_progression%ROWTYPE;
    v_state public.user_challenge_state%ROWTYPE;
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
    v_all_day_completed BOOLEAN := false;
    v_completed_day_count INT;
BEGIN
    IF (auth.jwt()->>'role') = 'anon' OR (auth.role() = 'authenticated' AND auth.uid() != p_user_id) THEN 
        RAISE EXCEPTION 'Unauthorized: Caller cannot complete mission for another user'; 
    END IF;

    -- Resolve user timezone and daily date
    BEGIN
        SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
        IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
        v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN OTHERS THEN
        v_profile_tz := 'UTC';
        v_daily_date := (now() AT TIME ZONE 'UTC')::DATE;
    END;

    -- Lock mission row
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

    -- Mark mission completed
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

    -- Update stats
    INSERT INTO public.user_stats (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1,
        total_pushups = total_pushups + (CASE WHEN v_mission.title ILIKE '%push%up%' OR v_mission.title ILIKE '%pushup%' THEN v_extracted_reps ELSE 0 END),
        total_squats = total_squats + (CASE WHEN v_mission.title ILIKE '%squat%' THEN v_extracted_reps ELSE 0 END),
        total_running_distance = total_running_distance + (CASE WHEN v_mission.title ILIKE '%run%' THEN v_extracted_reps ELSE 0 END),
        total_water_intake = total_water_intake + (CASE WHEN v_mission.title ILIKE '%water%' THEN v_extracted_reps ELSE 0 END),
        total_cardio_sessions = total_cardio_sessions + (CASE WHEN v_mission.category = 'CARDIO' THEN 1 ELSE 0 END),
        total_stretch_sessions = total_stretch_sessions + (CASE WHEN v_mission.category IN ('MOBILITY', 'MINDFULNESS') OR v_mission.title ILIKE '%stretch%' THEN 1 ELSE 0 END),
        total_sleep_days = total_sleep_days + (CASE WHEN v_mission.category IN ('RECOVERY', 'MINDFULNESS') OR v_mission.title ILIKE '%sleep%' THEN 1 ELSE 0 END)
    WHERE user_id = p_user_id;

    -- Update daily progress score
    PERFORM public.add_daily_progress(p_user_id, 10);

    -- Record daily activity for streak
    v_streak_result := public.record_daily_activity(p_user_id);
    v_streak := (v_streak_result->>'current_streak')::int;
    v_is_new_day := (v_streak_result->>'is_new_day')::boolean;

    -- Determine source and occurrence_key
    IF v_mission.mission_type = 'personal' THEN
        v_source := 'personal_task';
        v_occurrence_key := 'task_' || p_mission_id::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

    -- Grant XP authoritatively with dual caps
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

    -- Append metadata to rewards_history ledger entry
    UPDATE public.rewards_history
    SET metadata = jsonb_build_object(
        'tier', v_mission.metadata->>'tier',
        'challenge_day', (v_mission.metadata->>'day')::int,
        'cycle', (v_mission.metadata->>'cycle')::int,
        'category', v_mission.category,
        'is_checkpoint', (v_mission.metadata->>'is_checkpoint')::boolean
    )
    WHERE user_id = p_user_id AND occurrence_key = v_occurrence_key;

    -- Evaluate whether all 4 daily challenge missions for the day are completed
    IF v_mission.mission_type = 'system' THEN
        SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id FOR UPDATE;

        IF v_state.user_id IS NOT NULL THEN
            SELECT COUNT(DISTINCT category) INTO v_completed_day_count
            FROM public.user_missions
            WHERE user_id = p_user_id
              AND mission_type = 'system'
              AND (metadata->>'day') = v_state.current_day::text
              AND (metadata->>'cycle') = v_state.current_cycle::text
              AND is_completed = true;

            IF v_completed_day_count >= 4 THEN
                v_all_day_completed := true;
                UPDATE public.user_challenge_state
                SET day_status = 'completed',
                    last_completed_at = now(),
                    updated_at = now()
                WHERE user_id = p_user_id;
            END IF;
        END IF;
    END IF;

    -- Evaluate achievements
    SELECT COALESCE(json_agg(row_to_json(ach)), '[]'::json) INTO v_unlocked_achievements
    FROM public.evaluate_achievements(p_user_id) ach;

    -- Fetch final user progression
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'base_xp_awarded', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'requested_xp', COALESCE((v_mission_result->>'requested_xp')::int, 0),
        'base_coins_awarded', COALESCE((v_mission_result->>'coins_granted')::int, 0),
        'streak_data', v_streak_result,
        'streak_awarded', false,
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
        'capped', COALESCE((v_mission_result->>'capped')::boolean, false),
        'day_completed', v_all_day_completed
    );
END;
$$;

-- 4. PERMISSIONS: REVOKE FROM PUBLIC & anon, GRANT ONLY TO authenticated & service_role
REVOKE ALL ON FUNCTION public.generate_daily_missions(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_daily_challenge_missions(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.generate_daily_missions(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_daily_challenge_missions(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) TO authenticated, service_role;
