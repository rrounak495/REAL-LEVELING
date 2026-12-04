-- supabase/migrations/20260910000000_sprint_11_streak_fix.sql
-- Production-Ready Streak Engine Fix & Hardening

-- 1. Redefine record_daily_activity RPC with strict idempotency and timezone handling
CREATE OR REPLACE FUNCTION public.record_daily_activity(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
    v_days_missed INT;
BEGIN
    IF auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- 1. Determine Local Date from user profile timezone
    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;

    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    -- 2. Lock the row for update
    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO public.user_stats (
            user_id, 
            last_activity_date, 
            current_streak, 
            longest_streak, 
            streak_status, 
            available_recoveries
        )
        VALUES (
            p_user_id, 
            v_local_date, 
            1, 
            1, 
            'active', 
            1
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

    -- 3. Idempotency Check: if already recorded for today, return unchanged without mutating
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

    -- 4. Calculate Gap from previous activity date
    IF v_stats.last_activity_date IS NULL THEN
        -- First time completing an activity
        v_stats.current_streak := 1;
        v_stats.longest_streak := GREATEST(v_stats.longest_streak, 1);
        v_stats.streak_status := 'active';
        v_stats.last_activity_date := v_local_date;
        v_days_missed := 0;
    ELSE
        v_days_missed := (v_local_date - v_stats.last_activity_date) - 1;

        IF v_days_missed <= 0 THEN
            -- Consecutive day continuation (e.g. yesterday was last activity)
            v_stats.current_streak := v_stats.current_streak + 1;
            IF v_stats.current_streak > v_stats.longest_streak THEN
                v_stats.longest_streak := v_stats.current_streak;
                BEGIN
                    PERFORM public.evaluate_achievements(p_user_id);
                EXCEPTION WHEN OTHERS THEN
                    -- Non-fatal achievement evaluation
                END;
            END IF;
            v_stats.streak_status := 'active';
            v_stats.last_activity_date := v_local_date;
        ELSE
            -- Streak was broken (1 or more missed days)
            -- Starting fresh on today's completed activity
            v_stats.current_streak := 1;
            v_stats.streak_status := 'active';
            v_stats.last_activity_date := v_local_date;
        END IF;
    END IF;

    -- 5. Save State atomically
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
