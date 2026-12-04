-- ==============================================================================
-- Migration: 20261023180000_authoritative_streak_reconciliation.sql
-- Description: Establishes single authoritative streak calculation, ensures
--              timezone-safe idempotency in record_daily_activity, and provides
--              a safe idempotent recalculate_user_streak function based on
--              actual completion records in rewards_history.
-- ==============================================================================

-- 1. Redefine record_daily_activity with timezone safety and idempotent same-day preservation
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

    -- Determine user local calendar date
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

    -- Idempotent check: same-day or backward clock drift does not increment streak again
    IF v_stats.last_activity_date = v_local_date OR v_local_date < v_stats.last_activity_date THEN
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
        -- Days between local calendar dates (1 = consecutive, 2 = 1 day missed, etc.)
        v_days_missed := (v_local_date - v_stats.last_activity_date) - 1;

        IF v_days_missed <= 0 THEN
            -- Consecutive day completed: advance streak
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
            -- Genuine missed day beyond cutoff: start new streak of 1 today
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
        'is_new_day', true
    );
END;
$function$;

-- 2. Safe, Idempotent Function to Recalculate User Streak from Real Activity Ledger
CREATE OR REPLACE FUNCTION public.recalculate_user_streak(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
    v_yesterday DATE;
    v_dates DATE[];
    v_total_days INT;
    v_current_streak INT := 0;
    v_longest_streak INT := 0;
    v_temp_streak INT := 0;
    v_prev_date DATE := NULL;
    v_d DATE;
    v_check_date DATE;
    v_last_completed DATE := NULL;
    v_has_today BOOLEAN := false;
    v_has_yesterday BOOLEAN := false;
    v_existing_longest INT := 0;
BEGIN
    -- Strict IDOR Authorization Check
    IF auth.uid() IS DISTINCT FROM p_user_id AND auth.role() IS DISTINCT FROM 'service_role' THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    -- Determine user timezone
    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;

    BEGIN
        v_today := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_today := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;
    v_yesterday := v_today - 1;

    -- Collect all distinct qualifying completion dates from rewards_history
    SELECT ARRAY_AGG(act_date ORDER BY act_date ASC) INTO v_dates
    FROM (
        SELECT DISTINCT COALESCE(daily_date, (created_at AT TIME ZONE v_profile_tz)::DATE) as act_date
        FROM public.rewards_history
        WHERE user_id = p_user_id
          AND reward_type = 'xp'
          AND source IN ('daily_challenge', 'mission', 'personal_task', 'daily_completion')
    ) sub;

    v_total_days := COALESCE(array_length(v_dates, 1), 0);

    IF v_total_days > 0 THEN
        v_last_completed := v_dates[v_total_days];

        -- Check today and yesterday
        FOREACH v_d IN ARRAY v_dates LOOP
            IF v_d = v_today THEN v_has_today := true; END IF;
            IF v_d = v_yesterday THEN v_has_yesterday := true; END IF;

            -- Calculate all-time longest streak
            IF v_prev_date IS NULL THEN
                v_temp_streak := 1;
            ELSIF v_d = v_prev_date + 1 THEN
                v_temp_streak := v_temp_streak + 1;
            ELSE
                v_temp_streak := 1;
            END IF;
            v_prev_date := v_d;

            IF v_temp_streak > v_longest_streak THEN
                v_longest_streak := v_temp_streak;
            END IF;
        END LOOP;

        -- Calculate current streak backwards
        IF v_has_today THEN
            v_check_date := v_today;
            WHILE v_check_date = ANY(v_dates) LOOP
                v_current_streak := v_current_streak + 1;
                v_check_date := v_check_date - 1;
            END LOOP;
        ELSIF v_has_yesterday THEN
            v_check_date := v_yesterday;
            WHILE v_check_date = ANY(v_dates) LOOP
                v_current_streak := v_current_streak + 1;
                v_check_date := v_check_date - 1;
            END LOOP;
        ELSE
            v_current_streak := 0;
        END IF;
    END IF;

    -- Fetch existing longest_streak to preserve valid higher historical streaks
    SELECT longest_streak INTO v_existing_longest FROM public.user_stats WHERE user_id = p_user_id;
    v_longest_streak := GREATEST(COALESCE(v_existing_longest, 0), v_longest_streak, v_current_streak);

    -- Apply upsert to user_stats (handles existing or newly created rows)
    INSERT INTO public.user_stats (
        user_id, current_streak, longest_streak, last_activity_date, streak_status, available_recoveries
    )
    VALUES (
        p_user_id,
        v_current_streak,
        v_longest_streak,
        v_last_completed,
        CASE WHEN v_current_streak > 0 THEN 'active' ELSE 'broken' END,
        1
    )
    ON CONFLICT (user_id) DO UPDATE
    SET current_streak = EXCLUDED.current_streak,
        longest_streak = EXCLUDED.longest_streak,
        last_activity_date = COALESCE(EXCLUDED.last_activity_date, user_stats.last_activity_date),
        streak_status = EXCLUDED.streak_status,
        updated_at = NOW();

    RETURN jsonb_build_object(
        'user_id', p_user_id,
        'current_streak', v_current_streak,
        'longest_streak', v_longest_streak,
        'last_activity_date', v_last_completed,
        'total_active_days', v_total_days,
        'is_today_completed', v_has_today,
        'is_yesterday_completed', v_has_yesterday
    );
END;
$function$;

-- Revoke dangerous direct execution from anon/public
REVOKE EXECUTE ON FUNCTION public.recalculate_user_streak(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.recalculate_user_streak(uuid) TO authenticated, service_role;
