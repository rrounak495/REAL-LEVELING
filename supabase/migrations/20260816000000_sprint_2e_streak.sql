-- Sprint 2E: Daily Streak & Recovery Migration

-- 1. Add schema columns
ALTER TABLE public.user_stats 
ADD COLUMN IF NOT EXISTS last_activity_date DATE,
ADD COLUMN IF NOT EXISTS streak_status TEXT NOT NULL DEFAULT 'active' CHECK (streak_status IN ('active', 'recovery_pending')),
ADD COLUMN IF NOT EXISTS available_recoveries INT NOT NULL DEFAULT 1;

-- Seed existing active users to have last_activity_date = today to prevent mass breakage
UPDATE public.user_stats 
SET last_activity_date = (NOW() AT TIME ZONE 'UTC')::DATE 
WHERE last_activity_date IS NULL;

-- Lock down direct client updates to streak fields
REVOKE UPDATE (current_streak, longest_streak, last_activity_date, streak_status, available_recoveries) ON public.user_stats FROM authenticated, anon;

-- 2. Record Daily Activity RPC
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

    -- 1. Determine Local Date
    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;

    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    -- 2. Lock the row
    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO public.user_stats (user_id, last_activity_date, current_streak, longest_streak)
        VALUES (p_user_id, v_local_date, 1, 1)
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

    -- 3. Idempotency Check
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

    -- If currently pending recovery and they didn't act on it yesterday, it might naturally break now
    -- Or if they login today and it's STILL recovery pending, we just let the gap calculation handle it.
    
    -- 4. Calculate Gap
    IF v_stats.last_activity_date IS NULL THEN
        v_days_missed := 0;
    ELSE
        v_days_missed := (v_local_date - v_stats.last_activity_date) - 1;
    END IF;

    -- 5. Apply Logic
    IF v_days_missed <= 0 THEN
        v_stats.current_streak := v_stats.current_streak + 1;
        IF v_stats.current_streak > v_stats.longest_streak THEN
            v_stats.longest_streak := v_stats.current_streak;
            -- Trigger achievements check since longest_streak increased
            -- Assuming Sprint 2B evaluate_achievements exists. If it fails, we catch it so it doesn't break the streak.
            BEGIN
                PERFORM public.evaluate_achievements(p_user_id);
            EXCEPTION WHEN OTHERS THEN
                -- Ignore achievement evaluation failure
            END;
        END IF;
        v_stats.streak_status := 'active';
        v_stats.last_activity_date := v_local_date;
        
    ELSIF v_days_missed <= 2 THEN
        -- Recovery Pending (1 or 2 missed days)
        v_stats.streak_status := 'recovery_pending';
        
    ELSE
        -- Streak Broken (3+ missed days)
        v_stats.current_streak := 1;
        v_stats.streak_status := 'active';
        v_stats.last_activity_date := v_local_date;
    END IF;

    -- 6. Save State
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


-- 3. Recover Streak RPC
CREATE OR REPLACE FUNCTION public.recover_streak(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
BEGIN
    IF auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    
    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF v_stats.streak_status != 'recovery_pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recovery pending.');
    END IF;

    IF v_stats.available_recoveries <= 0 THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recoveries available.');
    END IF;

    -- Successful Recovery
    v_stats.available_recoveries := v_stats.available_recoveries - 1;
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

    UPDATE public.user_stats
    SET available_recoveries = v_stats.available_recoveries,
        current_streak = v_stats.current_streak,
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
        'available_recoveries', v_stats.available_recoveries
    );
END;
$$;


-- 4. Forfeit Streak RPC
CREATE OR REPLACE FUNCTION public.forfeit_streak_recovery(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_stats public.user_stats%ROWTYPE;
    v_profile_tz TEXT;
    v_local_date DATE;
BEGIN
    IF auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    SELECT timezone INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    
    BEGIN
        v_local_date := (NOW() AT TIME ZONE v_profile_tz)::DATE;
    EXCEPTION WHEN invalid_parameter_value THEN
        v_local_date := (NOW() AT TIME ZONE 'UTC')::DATE;
    END;

    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id FOR UPDATE;

    IF v_stats.streak_status != 'recovery_pending' THEN
        RETURN jsonb_build_object('success', false, 'error', 'No recovery pending to forfeit.');
    END IF;

    -- Break streak
    v_stats.current_streak := 1;
    v_stats.streak_status := 'active';
    v_stats.last_activity_date := v_local_date;

    UPDATE public.user_stats
    SET current_streak = v_stats.current_streak,
        streak_status = v_stats.streak_status,
        last_activity_date = v_stats.last_activity_date,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'status', v_stats.streak_status,
        'current_streak', v_stats.current_streak,
        'longest_streak', v_stats.longest_streak
    );
END;
$$;
