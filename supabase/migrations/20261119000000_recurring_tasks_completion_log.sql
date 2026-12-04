-- ==============================================================================
-- 20261119000000_recurring_tasks_completion_log.sql
-- Production fix for Recurring Tasks, Completion Logging, and Idempotent Midnight Reset
-- ==============================================================================

-- 1. Create user_mission_completions table
CREATE TABLE IF NOT EXISTS public.user_mission_completions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    mission_id UUID NOT NULL REFERENCES public.user_missions(id) ON DELETE CASCADE,
    local_date DATE NOT NULL,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    xp_awarded INT NOT NULL DEFAULT 10,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT user_mission_completions_unique_daily UNIQUE (user_id, mission_id, local_date)
);

-- 2. Indexes for high-frequency queries
CREATE INDEX IF NOT EXISTS idx_user_mission_completions_user_date 
    ON public.user_mission_completions (user_id, local_date);

CREATE INDEX IF NOT EXISTS idx_user_mission_completions_mission 
    ON public.user_mission_completions (mission_id);

-- 3. Row Level Security
ALTER TABLE public.user_mission_completions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own mission completions" ON public.user_mission_completions;
CREATE POLICY "Users can view own mission completions"
    ON public.user_mission_completions
    FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own mission completions" ON public.user_mission_completions;
DROP POLICY IF EXISTS "Users can delete own mission completions" ON public.user_mission_completions;
-- Direct INSERT and DELETE are strictly disallowed for clients. All completions and XP granting
-- must occur through the SECURITY DEFINER function complete_task_for_date.

-- 4. Backfill existing completed recurring tasks into completion log
INSERT INTO public.user_mission_completions (user_id, mission_id, local_date, completed_at, xp_awarded)
SELECT 
    um.user_id,
    um.id,
    (um.updated_at AT TIME ZONE COALESCE(p.timezone, 'UTC'))::DATE,
    um.updated_at,
    COALESCE(um.xp_reward, 10)
FROM public.user_missions um
LEFT JOIN public.profiles p ON p.id = um.user_id
WHERE um.mission_type = 'personal'
  AND um.is_completed = true
  AND (um.metadata->>'repeat' = 'daily' OR um.metadata->>'repeat' = 'weekdays')
ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;

-- 5. Reactivate recurring task templates by resetting is_completed = false
UPDATE public.user_missions
SET is_completed = false
WHERE mission_type = 'personal'
  AND is_completed = true
  AND (metadata->>'repeat' = 'daily' OR metadata->>'repeat' = 'weekdays');

-- 6. Update grant_xp to allow daily recurring personal tasks to be rewarded once per day
CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id UUID,
    p_amount INT,
    p_reward_type TEXT DEFAULT 'xp',
    p_source TEXT DEFAULT 'system',
    p_source_id UUID DEFAULT NULL,
    p_occurrence_key TEXT DEFAULT NULL,
    p_description TEXT DEFAULT 'XP Granted',
    p_coins INT DEFAULT 0,
    p_gems INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_profile_tz TEXT;
    v_daily_date DATE;
    v_occurrence_key TEXT := p_occurrence_key;
    v_requested_xp INT := COALESCE(p_amount, 0);
    v_actual_xp INT := 0;
    v_coins INT := 0; -- Default 0 coins
    v_gems INT := COALESCE(p_gems, 0);
    v_desc TEXT := p_description;
    v_mission RECORD;
    v_achievement RECORD;
    v_progression RECORD;
    v_old_level INT;
    v_new_level INT;
    v_leveled_up BOOLEAN := false;
    v_today_total_xp INT := 0;
    v_today_custom_xp INT := 0;
    v_today_custom_count INT := 0;
    v_today_challenge_xp INT := 0;
    v_global_remaining INT := 0;
    v_custom_remaining INT := 0;
    v_challenge_remaining INT := 0;
    v_capped BOOLEAN := false;
    v_currency_rewards JSONB := '{}'::jsonb;
    v_coins_from_levels INT := 0;
    v_diamonds_from_ranks INT := 0;
    v_unlocked_ranks JSONB := '[]'::jsonb;
BEGIN
    -- Authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot grant XP to another user';
    END IF;

    -- Resolve user timezone and daily date bucket
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

    -- Ensure progression row exists and obtain lock
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems, diamonds)
    VALUES (p_user_id, 0, 1, 0, 0, 0)
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_progression 
    FROM public.user_progression 
    WHERE id = p_user_id 
    FOR UPDATE;

    -- Idempotency check via occurrence_key
    IF p_occurrence_key IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.rewards_history WHERE user_id = p_user_id AND occurrence_key = p_occurrence_key) THEN
            SELECT COALESCE(SUM(xp), 0) INTO v_today_total_xp
            FROM public.rewards_history
            WHERE user_id = p_user_id AND daily_date = v_daily_date;

            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'duplicate', true,
                'xp_granted', 0,
                'requested_xp', v_requested_xp,
                'coins_granted', 0,
                'gems_granted', 0,
                'diamonds_granted', 0,
                'current_level', COALESCE(v_progression.current_level, 1),
                'total_xp', COALESCE(v_progression.total_xp, 0),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'new_coins', COALESCE(v_progression.coins, 0),
                'new_diamonds', COALESCE(v_progression.diamonds, 0),
                'new_gems', COALESCE(v_progression.gems, 0),
                'daily_xp_awarded', v_today_total_xp,
                'capped', (v_today_total_xp >= 200),
                'leveled_up', false
            );
        END IF;
    END IF;

    -- Anti-farming check for personal tasks (daily scoped so recurring tasks reset every day)
    IF p_source = 'personal_task' AND p_source_id IS NOT NULL THEN
        IF EXISTS (
            SELECT 1 FROM public.rewards_history
            WHERE user_id = p_user_id 
              AND source = 'personal_task' 
              AND source_id = p_source_id 
              AND daily_date = v_daily_date
              AND xp > 0
        ) THEN
            SELECT COALESCE(SUM(xp), 0) INTO v_today_total_xp
            FROM public.rewards_history
            WHERE user_id = p_user_id AND daily_date = v_daily_date;

            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'xp_granted', 0,
                'requested_xp', 10,
                'reason', 'task_already_rewarded_today',
                'current_level', COALESCE(v_progression.current_level, 1),
                'total_xp', COALESCE(v_progression.total_xp, 0),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'new_coins', COALESCE(v_progression.coins, 0),
                'new_diamonds', COALESCE(v_progression.diamonds, 0),
                'new_gems', COALESCE(v_progression.gems, 0),
                'daily_xp_awarded', v_today_total_xp
            );
        END IF;
    END IF;

    -- Anti-farming check for daily challenges
    IF p_source IN ('daily_challenge', 'mission') AND p_source_id IS NOT NULL THEN
        IF EXISTS (
            SELECT 1 FROM public.rewards_history
            WHERE user_id = p_user_id 
              AND source IN ('daily_challenge', 'mission') 
              AND source_id = p_source_id 
              AND daily_date = v_daily_date 
              AND xp > 0
        ) THEN
            SELECT COALESCE(SUM(xp), 0) INTO v_today_total_xp
            FROM public.rewards_history
            WHERE user_id = p_user_id AND daily_date = v_daily_date;

            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'xp_granted', 0,
                'requested_xp', v_requested_xp,
                'reason', 'challenge_already_rewarded',
                'current_level', COALESCE(v_progression.current_level, 1),
                'total_xp', COALESCE(v_progression.total_xp, 0),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'new_coins', COALESCE(v_progression.coins, 0),
                'new_diamonds', COALESCE(v_progression.diamonds, 0),
                'new_gems', COALESCE(v_progression.gems, 0),
                'daily_xp_awarded', v_today_total_xp
            );
        END IF;
    END IF;

    -- Calculate current daily totals within user's local date bucket
    SELECT COALESCE(SUM(xp), 0) INTO v_today_total_xp
    FROM public.rewards_history
    WHERE user_id = p_user_id AND daily_date = v_daily_date;

    SELECT COALESCE(SUM(xp), 0), COUNT(*) INTO v_today_custom_xp, v_today_custom_count
    FROM public.rewards_history
    WHERE user_id = p_user_id 
      AND daily_date = v_daily_date 
      AND source = 'personal_task'
      AND xp > 0;

    SELECT COALESCE(SUM(xp), 0) INTO v_today_challenge_xp
    FROM public.rewards_history
    WHERE user_id = p_user_id 
      AND daily_date = v_daily_date 
      AND source IN ('daily_challenge', 'mission');

    -- Global Cap: 200 XP
    v_global_remaining := GREATEST(0, 200 - v_today_total_xp);

    -- Authoritative Source Evaluation & Daily Cap Enforcement
    -- NOTE: Completing tasks or missions awards XP ONLY, NEVER COINS!
    IF p_source = 'personal_task' THEN
        v_requested_xp := 10;
        v_coins := 0; -- STRICT: 0 coins for personal tasks
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_desc := COALESCE(v_mission.title, 'Custom Task Completed');
            END IF;
        END IF;

        v_custom_remaining := GREATEST(0, 100 - v_today_custom_xp);

        IF v_today_custom_count >= 10 OR v_custom_remaining <= 0 OR v_global_remaining <= 0 THEN
            v_actual_xp := 0;
            v_capped := true;
        ELSE
            v_actual_xp := LEAST(10, v_custom_remaining, v_global_remaining);
            IF v_actual_xp < 10 THEN
                v_capped := true;
            END IF;
        END IF;

    ELSIF p_source IN ('daily_challenge', 'mission') THEN
        v_coins := 0; -- STRICT: 0 coins for daily challenge missions
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_requested_xp := COALESCE(v_mission.xp_reward, v_requested_xp);
                v_desc := COALESCE(v_mission.title, 'Daily Challenge Completed');
            END IF;
        END IF;

        v_challenge_remaining := GREATEST(0, 100 - v_today_challenge_xp);

        IF v_challenge_remaining <= 0 OR v_global_remaining <= 0 THEN
            v_actual_xp := 0;
            v_capped := true;
        ELSE
            v_actual_xp := LEAST(v_requested_xp, v_challenge_remaining, v_global_remaining);
            IF v_actual_xp < v_requested_xp THEN
                v_capped := true;
            END IF;
        END IF;

    ELSIF p_source = 'achievement' THEN
        -- Strict Achievement Policy:
        -- Level 10 awards 50 XP. All other achievements award 100 XP.
        -- Achievements NEVER award coins or gems.
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_achievement FROM public.achievements WHERE id = p_source_id;
            IF FOUND THEN
                IF (v_achievement.requirement_type = 'current_level' AND v_achievement.requirement_value = 10) OR v_achievement.name ILIKE '%level 10%' THEN
                    v_requested_xp := 50;
                ELSE
                    v_requested_xp := 100;
                END IF;
                v_desc := COALESCE(v_achievement.name, 'Achievement Unlocked');
            ELSE
                v_requested_xp := 100;
            END IF;
        ELSE
            v_requested_xp := 100;
        END IF;
        v_coins := 0;
        v_gems := 0;
        v_actual_xp := v_requested_xp;

    ELSE
        -- Fallback / other system events
        v_coins := COALESCE(p_coins, 0);
        IF v_global_remaining <= 0 THEN
            v_actual_xp := 0;
            v_capped := true;
        ELSE
            v_actual_xp := LEAST(v_requested_xp, v_global_remaining);
            IF v_actual_xp < v_requested_xp THEN
                v_capped := true;
            END IF;
        END IF;
    END IF;

    IF (v_today_total_xp + v_actual_xp) >= 200 AND p_source != 'achievement' THEN
        v_capped := true;
    END IF;

    -- Append audit entry to immutable rewards_history ledger
    INSERT INTO public.rewards_history (
        user_id, reward_type, source, source_id, occurrence_key, requested_xp, xp, coins, gems, description, daily_date, created_at
    ) VALUES (
        p_user_id, p_reward_type, p_source, p_source_id, v_occurrence_key, v_requested_xp, v_actual_xp, v_coins, v_gems, v_desc, v_daily_date, now()
    );

    -- Atomically increment lifetime progression counters
    UPDATE public.user_progression
    SET total_xp = total_xp + v_actual_xp,
        coins = coins + v_coins,
        gems = gems + v_gems,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    -- Update user_stats cumulative counters
    INSERT INTO public.user_stats (user_id, total_xp_earned, total_coins_earned, total_gems_earned)
    VALUES (p_user_id, v_actual_xp, v_coins, v_gems)
    ON CONFLICT (user_id) DO UPDATE
    SET total_xp_earned = COALESCE(public.user_stats.total_xp_earned, 0) + v_actual_xp,
        total_coins_earned = COALESCE(public.user_stats.total_coins_earned, 0) + v_coins,
        total_gems_earned = COALESCE(public.user_stats.total_gems_earned, 0) + v_gems,
        updated_at = now();

    -- Authoritative Level Calculation from formula-seeded progression_levels
    v_old_level := COALESCE(v_progression.current_level, 1);
    SELECT COALESCE(level, 1) INTO v_new_level
    FROM public.progression_levels
    WHERE required_total_xp <= v_progression.total_xp
    ORDER BY level DESC
    LIMIT 1;

    v_new_level := COALESCE(v_new_level, 1);

    IF v_new_level > v_old_level THEN
        UPDATE public.user_progression SET current_level = v_new_level WHERE id = p_user_id;
        v_leveled_up := true;

        IF v_new_level >= 6 THEN
            PERFORM public.evaluate_level_milestones(p_user_id);
        END IF;

        v_currency_rewards := public.award_level_and_rank_currencies(p_user_id, v_old_level, v_new_level);
        v_coins_from_levels := (v_currency_rewards->>'coins_awarded')::INT;
        v_diamonds_from_ranks := (v_currency_rewards->>'diamonds_awarded')::INT;
        v_unlocked_ranks := v_currency_rewards->'unlocked_ranks';

        SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_actual_xp,
        'requested_xp', v_requested_xp,
        'coins_granted', v_coins,
        'gems_granted', v_gems,
        'diamonds_granted', v_diamonds_from_ranks,
        'old_level', v_old_level,
        'current_level', v_new_level,
        'leveled_up', v_leveled_up,
        'coins_from_level_ups', v_coins_from_levels,
        'diamonds_from_rank_ups', v_diamonds_from_ranks,
        'unlocked_ranks', v_unlocked_ranks,
        'total_xp', v_progression.total_xp,
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_diamonds', v_progression.diamonds,
        'new_gems', v_progression.gems,
        'daily_xp_awarded', v_today_total_xp + v_actual_xp,
        'capped', v_capped,
        'daily_date', v_daily_date
    );
END;
$$;

-- 7. Update complete_mission to handle recurring tasks and log per-day completions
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
SET search_path = public, pg_temp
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
            RETURN jsonb_build_object('success', true, 'message', 'Already completed today', 'already_processed', true);
        END IF;

        -- Record daily completion
        INSERT INTO public.user_mission_completions (
            user_id, mission_id, local_date, completed_at, xp_awarded
        ) VALUES (
            p_user_id, p_mission_id, v_daily_date, now(), COALESCE(v_mission.xp_reward, 10)
        ) ON CONFLICT (user_id, mission_id, local_date) DO NOTHING;

        -- Keep template active (is_completed = false)
        UPDATE public.user_missions
        SET current_progress = required_count,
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

    -- Determine source and occurrence_key (daily scoped for both personal and challenge missions)
    IF v_mission.mission_type = 'personal' THEN
        v_source := 'personal_task';
        v_occurrence_key := 'task_' || p_mission_id::text || '_' || v_daily_date::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

    -- Grant XP authoritatively with dual caps (STRICT: 0 coins for task/mission completion)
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

-- 8. Explicit RPC complete_task_for_date
CREATE OR REPLACE FUNCTION public.complete_task_for_date(
    p_task_id UUID,
    p_local_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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

        -- Keep template active (is_completed = false)
        UPDATE public.user_missions
        SET current_progress = required_count,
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
