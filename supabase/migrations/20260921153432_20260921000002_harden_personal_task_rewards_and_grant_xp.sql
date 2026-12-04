-- Migration: 20260921000002_harden_personal_task_rewards_and_grant_xp.sql
-- Description: Harden grant_xp to enforce 20 XP / 5 coins cap on personal tasks,
-- and extend user_missions trigger to sanitize INSERT operations.

CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id UUID,
    p_amount INT,
    p_reward_type TEXT DEFAULT 'xp',
    p_source TEXT DEFAULT 'system',
    p_source_id UUID DEFAULT NULL,
    p_occurrence_key TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_coins INT DEFAULT 0,
    p_gems INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_expected_xp INT := p_amount;
    v_coins INT := p_coins;
    v_gems INT := p_gems;
    v_desc TEXT := p_description;
    v_mission RECORD;
    v_achievement RECORD;
    v_progression RECORD;
    v_old_level INT;
    v_new_level INT;
    v_leveled_up BOOLEAN := false;
BEGIN
    -- Authorization check
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot grant XP to another user';
    END IF;

    -- Source validation & authoritative reward calculation
    IF p_source = 'personal_task' THEN
        -- Personal task rewards must be strictly capped at 20 XP per task, 5 coins
        v_expected_xp := LEAST(COALESCE(p_amount, 20), 20);
        v_coins := LEAST(COALESCE(p_coins, 5), 5);
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_desc := COALESCE(v_mission.title, 'Personal Task Completed');
            END IF;
        END IF;
    ELSIF p_source = 'mission' THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_expected_xp := LEAST(COALESCE(v_mission.xp_reward, 50), 100);
                v_coins := LEAST(COALESCE(v_mission.coin_reward, 10), 20);
                v_desc := COALESCE(v_mission.title, 'Task Completed');
            END IF;
        END IF;
    ELSIF p_source = 'achievement' THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_achievement FROM public.achievements WHERE id = p_source_id;
            IF FOUND THEN
                v_expected_xp := COALESCE(v_achievement.xp_reward, 0);
                v_coins := COALESCE(v_achievement.coin_reward, 0);
                v_gems := COALESCE(v_achievement.gem_reward, 0);
                v_desc := COALESCE(v_achievement.name, 'Achievement Unlocked');
            END IF;
        END IF;
    ELSIF p_source = 'streak' THEN
        v_expected_xp := 500;
        v_coins := 100;
        v_desc := COALESCE(p_description, 'Streak Milestone Reached');
    ELSIF p_source = 'daily_completion' THEN
        v_expected_xp := 300;
        v_coins := 50;
        v_gems := 10;
        v_desc := COALESCE(p_description, 'All Daily Tasks Completed');
    END IF;

    v_expected_xp := COALESCE(v_expected_xp, 0);
    v_coins := COALESCE(v_coins, 0);
    v_gems := COALESCE(v_gems, 0);
    v_desc := COALESCE(v_desc, 'XP Awarded');

    -- Idempotency check via rewards_history
    IF p_occurrence_key IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.rewards_history WHERE user_id = p_user_id AND occurrence_key = p_occurrence_key) THEN
            SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'xp_granted', 0,
                'coins_granted', 0,
                'gems_granted', 0,
                'current_level', COALESCE(v_progression.current_level, 1),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'new_coins', COALESCE(v_progression.coins, 0),
                'new_gems', COALESCE(v_progression.gems, 0)
            );
        END IF;

        INSERT INTO public.rewards_history (
            user_id, reward_type, source, source_id, xp, coins, gems, occurrence_key, description, created_at
        ) VALUES (
            p_user_id, p_reward_type, p_source, p_source_id, v_expected_xp, v_coins, v_gems, p_occurrence_key, v_desc, now()
        );
    ELSE
        INSERT INTO public.rewards_history (
            user_id, reward_type, source, source_id, xp, coins, gems, description, created_at
        ) VALUES (
            p_user_id, p_reward_type, p_source, p_source_id, v_expected_xp, v_coins, v_gems, v_desc, now()
        );
    END IF;

    -- Ensure user_progression row exists and lock for update
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems)
    VALUES (p_user_id, v_expected_xp, 1, v_coins, v_gems)
    ON CONFLICT (id) DO UPDATE
    SET total_xp = public.user_progression.total_xp + v_expected_xp,
        coins = public.user_progression.coins + v_coins,
        gems = public.user_progression.gems + v_gems,
        updated_at = now()
    RETURNING * INTO v_progression;

    -- Ensure user_stats row exists and update cumulative counters
    INSERT INTO public.user_stats (user_id, total_xp_earned, total_coins_earned, total_gems_earned)
    VALUES (p_user_id, v_expected_xp, v_coins, v_gems)
    ON CONFLICT (user_id) DO UPDATE
    SET total_xp_earned = COALESCE(public.user_stats.total_xp_earned, 0) + v_expected_xp,
        total_coins_earned = COALESCE(public.user_stats.total_coins_earned, 0) + v_coins,
        total_gems_earned = COALESCE(public.user_stats.total_gems_earned, 0) + v_gems,
        updated_at = now();

    -- Deterministic Level Calculation from progression_levels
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
    END IF;

    -- Automatic Milestone Reward Evaluation on reaching Level 20+
    IF v_new_level >= 20 THEN
        PERFORM public.evaluate_level_milestones(p_user_id);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_expected_xp,
        'coins_granted', v_coins,
        'gems_granted', v_gems,
        'old_level', v_old_level,
        'current_level', v_new_level,
        'leveled_up', v_leveled_up,
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_gems', v_progression.gems
    );
END;
$$;

-- Ensure grant_xp cannot be executed by client roles across all overloads
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN 
        SELECT oid::regprocedure AS func_sig
        FROM pg_proc
        WHERE proname = 'grant_xp'
          AND pronamespace = 'public'::regnamespace
    LOOP
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated;', r.func_sig);
    END LOOP;
END;
$$;

-- Update user_missions trigger to sanitize INSERT and protect UPDATE
CREATE OR REPLACE FUNCTION public.protect_user_missions_system_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF TG_OP = 'INSERT' THEN
            NEW.is_completed := false;
            IF NEW.mission_type = 'personal' THEN
                NEW.xp_reward := LEAST(COALESCE(NEW.xp_reward, 20), 20);
                NEW.coin_reward := LEAST(COALESCE(NEW.coin_reward, 5), 5);
            END IF;
        ELSIF TG_OP = 'UPDATE' THEN
            IF OLD.mission_type != 'personal' THEN
                RAISE EXCEPTION 'Direct update of system missions is prohibited. Use complete_mission RPC.';
            END IF;
            IF NEW.is_completed IS DISTINCT FROM OLD.is_completed AND NEW.is_completed = true THEN
                RAISE EXCEPTION 'Direct completion of missions is prohibited. Use complete_mission RPC.';
            END IF;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_missions_system_columns ON public.user_missions;
CREATE TRIGGER trg_protect_user_missions_system_columns
    BEFORE INSERT OR UPDATE ON public.user_missions
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_user_missions_system_columns();
