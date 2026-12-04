-- ============================================================================
-- Migration: 20261120000000_production_incident_backward_compatibility_hotfix.sql
-- Description: Comprehensive production incident hotfix:
--   1. Restore profiles.hide_profile_from_friends column & index
--   2. Restore user_daily_activity table + RLS + sync_daily_activity RPC
--   3. Restore get_daily_challenge_missions RPC for existing app versions
--   4. Fix complete_mission and complete_task_for_date so recurring personal tasks
--      set is_completed = true on the day of completion (fixing task revert bug)
--   5. Provide server-side recurring task daily rollover (rollover_user_recurring_tasks)
--   6. Restore test user e7110ca0-c598-487b-8c5e-0d9eb51adc19 to clean baseline
--   7. Repair active state for user 7a72e915-d30d-4745-819d-56933a3da8d7 (Gym task)
-- Wrapped in a transaction for atomic, safe deployment.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. RESTORE profiles.hide_profile_from_friends
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS hide_profile_from_friends BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profiles_hide_profile_from_friends
ON public.profiles(hide_profile_from_friends)
WHERE hide_profile_from_friends = true;


-- ----------------------------------------------------------------------------
-- 2. RESTORE user_daily_activity TABLE AND POLICIES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_daily_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_date DATE NOT NULL,
    steps INTEGER NOT NULL DEFAULT 0 CHECK (steps >= 0),
    distance_km NUMERIC(8, 2) NOT NULL DEFAULT 0.00 CHECK (distance_km >= 0),
    active_minutes INTEGER NOT NULL DEFAULT 0 CHECK (active_minutes >= 0),
    workouts_count INTEGER NOT NULL DEFAULT 0 CHECK (workouts_count >= 0),
    source TEXT NOT NULL DEFAULT 'device_pedometer',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT user_daily_activity_user_date_uniq UNIQUE (user_id, activity_date)
);

ALTER TABLE public.user_daily_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can insert their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can update their own daily activity" ON public.user_daily_activity;

CREATE POLICY "Users can view their own daily activity"
    ON public.user_daily_activity
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own daily activity"
    ON public.user_daily_activity
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own daily activity"
    ON public.user_daily_activity
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_user_daily_activity_user_date
    ON public.user_daily_activity (user_id, activity_date DESC);

GRANT SELECT, INSERT, UPDATE ON TABLE public.user_daily_activity TO authenticated;
GRANT ALL ON TABLE public.user_daily_activity TO service_role;


-- ----------------------------------------------------------------------------
-- 3. RESTORE sync_daily_activity RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_daily_activity(
    p_user_id UUID,
    p_date DATE,
    p_steps INTEGER,
    p_distance_km NUMERIC,
    p_active_minutes INTEGER,
    p_workouts INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
    v_record public.user_daily_activity%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL OR (auth.jwt()->>'role' != 'service_role' AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: caller must be authenticated as user %', p_user_id;
    END IF;

    INSERT INTO public.user_daily_activity (
        user_id,
        activity_date,
        steps,
        distance_km,
        active_minutes,
        workouts_count,
        updated_at
    )
    VALUES (
        p_user_id,
        p_date,
        GREATEST(0, COALESCE(p_steps, 0)),
        GREATEST(0.00, COALESCE(p_distance_km, 0.00)),
        GREATEST(0, COALESCE(p_active_minutes, 0)),
        GREATEST(0, COALESCE(p_workouts, 0)),
        timezone('utc'::text, now())
    )
    ON CONFLICT (user_id, activity_date)
    DO UPDATE SET
        steps = GREATEST(public.user_daily_activity.steps, EXCLUDED.steps),
        distance_km = GREATEST(public.user_daily_activity.distance_km, EXCLUDED.distance_km),
        active_minutes = GREATEST(public.user_daily_activity.active_minutes, EXCLUDED.active_minutes),
        workouts_count = GREATEST(public.user_daily_activity.workouts_count, EXCLUDED.workouts_count),
        updated_at = timezone('utc'::text, now())
    RETURNING * INTO v_record;

    RETURN jsonb_build_object(
        'success', true,
        'activity_date', v_record.activity_date,
        'steps', v_record.steps,
        'distance_km', v_record.distance_km,
        'active_minutes', v_record.active_minutes,
        'workouts_count', v_record.workouts_count,
        'updated_at', v_record.updated_at
    );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_daily_activity(UUID, DATE, INTEGER, NUMERIC, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_daily_activity(UUID, DATE, INTEGER, NUMERIC, INTEGER, INTEGER) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 4. RECURRING TASK ROLLOVER RPC (SERVER-AUTHORITATIVE RESET)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rollover_user_recurring_tasks(p_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
BEGIN
    BEGIN
        SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
        IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
        v_today := (now() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN OTHERS THEN
        v_today := (now() AT TIME ZONE 'UTC')::DATE;
    END;

    -- Reset recurring personal tasks that were completed on an earlier date
    -- and have NO completion record for today.
    UPDATE public.user_missions
    SET is_completed = false,
        current_progress = 0,
        updated_at = now()
    WHERE user_id = p_user_id
      AND mission_type = 'personal'
      AND (metadata->>'repeat') IN ('daily', 'weekdays')
      AND is_completed = true
      AND NOT EXISTS (
          SELECT 1 FROM public.user_mission_completions
          WHERE user_id = p_user_id
            AND mission_id = public.user_missions.id
            AND local_date = v_today
      );
END;
$$;

REVOKE ALL ON FUNCTION public.rollover_user_recurring_tasks(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rollover_user_recurring_tasks(UUID) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 5. RESTORE get_daily_challenge_missions RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_daily_challenge_missions(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_state public.user_challenge_state%ROWTYPE;
    v_missions JSONB;
BEGIN
    IF auth.uid() IS NULL OR (auth.jwt()->>'role' != 'service_role' AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot view challenge missions for another user';
    END IF;

    -- Ensure daily missions are initialized/checked
    PERFORM public.generate_daily_missions(p_user_id);

    -- Ensure recurring tasks rollover for new day
    PERFORM public.rollover_user_recurring_tasks(p_user_id);

    SELECT * INTO v_state 
    FROM public.user_challenge_state 
    WHERE user_id = p_user_id;

    IF v_state.user_id IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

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

REVOKE ALL ON FUNCTION public.get_daily_challenge_missions(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_daily_challenge_missions(UUID) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 6. UPDATE complete_mission (FIX REVERT BUG & PRESERVE COMPATIBILITY)
-- ----------------------------------------------------------------------------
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
SET search_path TO 'public', 'pg_temp'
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
    v_repeat TEXT;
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

    -- Trigger recurring rollover first
    PERFORM public.rollover_user_recurring_tasks(p_user_id);

    -- Lock mission row
    SELECT * INTO v_mission
    FROM public.user_missions
    WHERE id = p_mission_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Mission not found');
    END IF;

    v_repeat := COALESCE(v_mission.metadata->>'repeat', 'once');

    -- Branch completion based on recurring task vs one-time
    IF v_mission.mission_type = 'personal' AND v_repeat IN ('daily', 'weekdays') THEN
        -- Check per-day completion log
        IF EXISTS (
            SELECT 1 FROM public.user_mission_completions
            WHERE user_id = p_user_id
              AND mission_id = p_mission_id
              AND local_date = v_daily_date
        ) THEN
            -- Ensure is_completed reflects true state
            IF NOT v_mission.is_completed THEN
                UPDATE public.user_missions
                SET is_completed = true, current_progress = required_count, updated_at = now()
                WHERE id = p_mission_id;
            END IF;
            RETURN jsonb_build_object('success', true, 'message', 'Already completed today', 'already_processed', true);
        END IF;

        -- Record daily completion in log
        INSERT INTO public.user_mission_completions (
            user_id, mission_id, local_date, completed_at, xp_awarded
        ) VALUES (
            p_user_id, p_mission_id, v_daily_date, now(), COALESCE(v_mission.xp_reward, 10)
        ) ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;

        -- Mark task completed for today so all clients (old & new) see it as completed!
        UPDATE public.user_missions
        SET is_completed = true,
            current_progress = required_count,
            updated_at = now()
        WHERE id = p_mission_id;
    ELSE
        -- Single-use personal task or system mission
        IF v_mission.is_completed THEN
            RETURN jsonb_build_object('success', true, 'message', 'Already completed', 'already_processed', true);
        END IF;

        UPDATE public.user_missions
        SET is_completed = true,
            current_progress = required_count,
            updated_at = now()
        WHERE id = p_mission_id;

        IF v_mission.mission_type = 'personal' THEN
            INSERT INTO public.user_mission_completions (
                user_id, mission_id, local_date, completed_at, xp_awarded
            ) VALUES (
                p_user_id, p_mission_id, v_daily_date, now(), COALESCE(v_mission.xp_reward, 10)
            ) ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;
        END IF;
    END IF;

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
        v_occurrence_key := 'task_' || p_mission_id::text || '_' || v_daily_date::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

    -- Grant XP authoritatively with dual caps (0 coins for task completion)
    v_mission_result := public.grant_xp(
        p_user_id, 
        v_mission.xp_reward, 
        'xp', 
        v_source, 
        p_mission_id, 
        v_occurrence_key,
        v_mission.title,
        0,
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
        'base_coins_awarded', 0,
        'coins_from_level_ups', COALESCE((v_mission_result->>'coins_from_level_ups')::int, 0),
        'diamonds_from_rank_ups', COALESCE((v_mission_result->>'diamonds_from_rank_ups')::int, 0),
        'unlocked_ranks', COALESCE(v_mission_result->'unlocked_ranks', '[]'::jsonb),
        'streak_data', v_streak_result,
        'streak_awarded', false,
        'unlocked_achievements', v_unlocked_achievements,
        'total_xp_gained', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'total_coins_gained', COALESCE((v_mission_result->>'coins_from_level_ups')::int, 0),
        'total_gems_gained', 0,
        'leveled_up', COALESCE((v_mission_result->>'leveled_up')::boolean, false),
        'new_level', COALESCE((v_mission_result->>'current_level')::int, v_progression.current_level),
        'total_xp', v_progression.total_xp,
        'current_coins', v_progression.coins,
        'current_gems', v_progression.gems,
        'current_diamonds', v_progression.diamonds,
        'daily_xp_awarded', COALESCE((v_mission_result->>'daily_xp_awarded')::int, 0),
        'capped', COALESCE((v_mission_result->>'capped')::boolean, false),
        'day_completed', v_all_day_completed
    );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 7. UPDATE complete_task_for_date (FIX REVERT BUG FOR DATE-BASED CALLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_task_for_date(p_task_id uuid, p_local_date date DEFAULT NULL::date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_mission public.user_missions%ROWTYPE;
    v_profile_tz TEXT;
    v_daily_date DATE;
    v_repeat TEXT;
    v_mission_result JSONB;
    v_streak_result JSONB;
    v_progression public.user_progression%ROWTYPE;
    v_occurrence_key TEXT;
    v_extracted_reps INT;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Caller must be authenticated';
    END IF;

    -- Resolve timezone and target date
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = v_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;

    IF p_local_date IS NOT NULL THEN
        v_daily_date := p_local_date;
    ELSE
        v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;
    END IF;

    -- Rollover check
    PERFORM public.rollover_user_recurring_tasks(v_user_id);

    -- Lock mission row
    SELECT * INTO v_mission
    FROM public.user_missions
    WHERE id = p_task_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Task not found');
    END IF;

    v_repeat := COALESCE(v_mission.metadata->>'repeat', 'once');

    -- Idempotency check
    IF v_repeat IN ('daily', 'weekdays') THEN
        IF EXISTS (
            SELECT 1 FROM public.user_mission_completions
            WHERE user_id = v_user_id
              AND mission_id = p_task_id
              AND local_date = v_daily_date
        ) THEN
            IF NOT v_mission.is_completed THEN
                UPDATE public.user_missions
                SET is_completed = true, current_progress = required_count, updated_at = now()
                WHERE id = p_task_id;
            END IF;
            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'message', 'Task already completed for date ' || v_daily_date::text
            );
        END IF;

        -- Insert completion log
        INSERT INTO public.user_mission_completions (
            user_id, mission_id, local_date, completed_at, xp_awarded
        ) VALUES (
            v_user_id, p_task_id, v_daily_date, now(), COALESCE(v_mission.xp_reward, 10)
        ) ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;

        -- Mark task completed for today!
        UPDATE public.user_missions
        SET is_completed = true,
            current_progress = required_count,
            updated_at = now()
        WHERE id = p_task_id;
    ELSE
        -- Once task
        IF v_mission.is_completed THEN
            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'message', 'Task already completed'
            );
        END IF;

        UPDATE public.user_missions
        SET is_completed = true,
            current_progress = required_count,
            updated_at = now()
        WHERE id = p_task_id;

        INSERT INTO public.user_mission_completions (
            user_id, mission_id, local_date, completed_at, xp_awarded
        ) VALUES (
            v_user_id, p_task_id, v_daily_date, now(), COALESCE(v_mission.xp_reward, 10)
        ) ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;
    END IF;

    -- Extract reps for stats
    v_extracted_reps := COALESCE((substring(v_mission.title from '([0-9]+)'))::integer, v_mission.required_count);
    IF v_extracted_reps IS NULL OR v_extracted_reps <= 0 THEN
        v_extracted_reps := v_mission.required_count;
    END IF;

    -- Update stats
    INSERT INTO public.user_stats (user_id) VALUES (v_user_id) ON CONFLICT (user_id) DO NOTHING;
    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1
    WHERE user_id = v_user_id;

    -- Daily progress
    PERFORM public.add_daily_progress(v_user_id, 10);

    -- Streak
    v_streak_result := public.record_daily_activity(v_user_id);

    -- Grant XP with occurrence key scoped to task and date
    v_occurrence_key := 'task_' || p_task_id::text || '_' || v_daily_date::text;
    v_mission_result := public.grant_xp(
        v_user_id,
        COALESCE(v_mission.xp_reward, 10),
        'xp',
        'personal_task',
        p_task_id,
        v_occurrence_key,
        v_mission.title,
        0,
        0
    );

    SELECT * INTO v_progression FROM public.user_progression WHERE id = v_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'task_id', p_task_id,
        'local_date', v_daily_date,
        'base_xp_awarded', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'total_xp_gained', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'total_xp', v_progression.total_xp,
        'current_level', v_progression.current_level,
        'leveled_up', COALESCE((v_mission_result->>'leveled_up')::boolean, false),
        'already_processed', false,
        'streak_data', v_streak_result
    );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_task_for_date(uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_task_for_date(uuid, date) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 8. UPDATE record_daily_activity TO CALL ROLLOVER
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_daily_activity(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
    v_days_missed INT;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id AND (auth.jwt()->>'role') != 'service_role' THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;

    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    -- Ensure recurring tasks rollover for the current local date
    PERFORM public.rollover_user_recurring_tasks(p_user_id);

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
$$;

REVOKE ALL ON FUNCTION public.record_daily_activity(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_daily_activity(uuid) TO authenticated, service_role;


-- ----------------------------------------------------------------------------
-- 9. USER_MISSION_COMPLETIONS RLS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can insert own mission completions" ON public.user_mission_completions;
CREATE POLICY "Users can insert own mission completions"
    ON public.user_mission_completions
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own mission completions" ON public.user_mission_completions;
CREATE POLICY "Users can delete own mission completions"
    ON public.user_mission_completions
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);


-- ----------------------------------------------------------------------------
-- 10. DATA REPAIR FOR REAL USERS
-- ----------------------------------------------------------------------------
-- Clean test state from user e7110ca0-c598-487b-8c5e-0d9eb51adc19 (piyusha)
UPDATE public.user_progression
SET total_xp = 0, current_level = 1, coins = 0, gems = 0, updated_at = now()
WHERE id = 'e7110ca0-c598-487b-8c5e-0d9eb51adc19';

UPDATE public.user_stats
SET total_workouts = 0, current_streak = 0, longest_streak = 0, last_activity_date = NULL, updated_at = now()
WHERE user_id = 'e7110ca0-c598-487b-8c5e-0d9eb51adc19';

DELETE FROM public.user_mission_completions
WHERE user_id = 'e7110ca0-c598-487b-8c5e-0d9eb51adc19';

DELETE FROM public.rewards_history
WHERE user_id = 'e7110ca0-c598-487b-8c5e-0d9eb51adc19';

-- Fix Rounak's task 'Gym' (6b155ea7-ef6e-4c7c-bacc-a81a86f33830) from 2026-11-20
UPDATE public.user_missions
SET is_completed = true, current_progress = required_count, updated_at = now()
WHERE id = '6b155ea7-ef6e-4c7c-bacc-a81a86f33830'
  AND user_id = '7a72e915-d30d-4745-819d-56933a3da8d7';

COMMIT;
