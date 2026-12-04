-- Migration: 20260813000000_sprint_2b_achievements_engine.sql
-- Purpose: Secures achievements and creates authoritative backend evaluator

-- 1. Revoke client insert access
DROP POLICY IF EXISTS "Users can insert their own achievements" ON public.user_achievements;

-- 2. Create Authoritative Evaluator RPC
CREATE OR REPLACE FUNCTION public.evaluate_achievements(p_user_id UUID)
RETURNS TABLE (
    id UUID,
    name TEXT,
    description TEXT,
    requirement_type TEXT,
    requirement_value INT,
    xp_reward INT,
    coin_reward INT,
    gem_reward INT,
    badge_id UUID,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_stats RECORD;
    v_progression RECORD;
    v_new_ach RECORD;
BEGIN
    -- Verify auth
    IF auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Fetch state
    SELECT * INTO v_stats FROM public.user_stats WHERE user_id = p_user_id;
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    -- Create temporary table to store newly unlocked achievements
    CREATE TEMP TABLE tmp_unlocked (
        id UUID,
        name TEXT,
        description TEXT,
        requirement_type TEXT,
        requirement_value INT,
        xp_reward INT,
        coin_reward INT,
        gem_reward INT,
        badge_id UUID,
        created_at TIMESTAMPTZ
    ) ON COMMIT DROP;

    -- Evaluate conditions for locked achievements
    FOR v_new_ach IN
        SELECT a.*
        FROM public.achievements a
        LEFT JOIN public.user_achievements ua 
            ON a.id = ua.achievement_id AND ua.user_id = p_user_id
        WHERE ua.id IS NULL
        AND (
            (a.requirement_type = 'total_pushups' AND COALESCE(v_stats.total_pushups, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_squats' AND COALESCE(v_stats.total_squats, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_running_distance' AND COALESCE(v_stats.total_running_distance, 0) >= a.requirement_value) OR
            (a.requirement_type = 'longest_streak' AND COALESCE(v_stats.longest_streak, 0) >= a.requirement_value) OR
            (a.requirement_type = 'current_level' AND COALESCE(v_progression.current_level, 1) >= a.requirement_value) OR
            (a.requirement_type = 'total_workouts' AND COALESCE(v_stats.total_workouts, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_water_intake' AND COALESCE(v_stats.total_water_intake, 0) >= a.requirement_value)
        )
    LOOP
        -- Idempotent Unlock + Reward Transaction
        BEGIN
            INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
            VALUES (p_user_id, v_new_ach.id, now());

            -- Automatically reward XP using authoritative grant_xp
            IF v_new_ach.xp_reward > 0 THEN
                PERFORM public.grant_xp(
                    p_user_id, 
                    0, 
                    'achievement_unlock', 
                    'achievement', 
                    v_new_ach.id, 
                    'achievement_unlock_' || v_new_ach.id
                );
            END IF;
            
            -- Push to return table
            INSERT INTO tmp_unlocked VALUES (
                v_new_ach.id, v_new_ach.name, v_new_ach.description, 
                v_new_ach.requirement_type, v_new_ach.requirement_value, 
                v_new_ach.xp_reward, v_new_ach.coin_reward, v_new_ach.gem_reward, 
                v_new_ach.badge_id, v_new_ach.created_at
            );
        EXCEPTION WHEN unique_violation THEN
            -- Caught concurrent unlock race condition, ignore silently
            NULL;
        END;
    END LOOP;

    RETURN QUERY SELECT * FROM tmp_unlocked;
END;
$$;
