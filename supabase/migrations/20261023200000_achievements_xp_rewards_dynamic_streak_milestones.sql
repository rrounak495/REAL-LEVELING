-- ==============================================================================
-- Migration: 20261023200000_achievements_xp_rewards_dynamic_streak_milestones.sql
-- Description: 
--   1. Authoritative Achievement XP Rewards:
--      - Level 10: 50 XP only, 0 Coins.
--      - Every other achievement: 100 XP only, 0 Coins.
--   2. Strict Removal of Coins & Gems:
--      - All achievements have coin_reward = 0 and gem_reward = 0.
--      - grant_xp and evaluate_achievements strictly award 0 coins for achievements.
--   3. Progressive Dynamic Streak Milestones:
--      - Seeds 7 milestone stages: 7, 14, 30, 60, 90, 180, 365 days.
--      - Sequential unlock enforcement (milestone N unlocks only after milestone N-1).
--   4. Idempotency & Duplicate Prevention:
--      - Unique occurrence key 'achievement_unlock_' || id prevents double awards.
--      - Unique constraint on user_achievements(user_id, achievement_id).
-- ==============================================================================

BEGIN;

-- 1. Ensure unique constraint on (requirement_type, requirement_value) for upsert safety
CREATE UNIQUE INDEX IF NOT EXISTS idx_achievements_req_unique 
    ON public.achievements(requirement_type, requirement_value);

-- 2. Sanitize all existing achievements to have 0 coins and 0 gems
UPDATE public.achievements 
SET coin_reward = 0, gem_reward = 0;

-- 3. Set authoritative XP rewards on existing achievements
-- Level 10: 50 XP only
UPDATE public.achievements 
SET xp_reward = 50 
WHERE requirement_type = 'current_level' AND requirement_value = 10;

-- Every other achievement: 100 XP only
UPDATE public.achievements 
SET xp_reward = 100 
WHERE NOT (requirement_type = 'current_level' AND requirement_value = 10);

-- 4. Seed / Upsert the 7 progressive streak milestone definitions
INSERT INTO public.achievements (name, description, requirement_type, requirement_value, xp_reward, coin_reward, gem_reward)
VALUES
    ('7 Day Streak', 'Maintain a 7 day streak', 'longest_streak', 7, 100, 0, 0),
    ('14 Day Streak', 'Maintain a 14 day streak', 'longest_streak', 14, 100, 0, 0),
    ('30 Day Streak', 'Maintain a 30 day streak', 'longest_streak', 30, 100, 0, 0),
    ('60 Day Streak', 'Maintain a 60 day streak', 'longest_streak', 60, 100, 0, 0),
    ('90 Day Streak', 'Maintain a 90 day streak', 'longest_streak', 90, 100, 0, 0),
    ('180 Day Streak', 'Maintain a 180 day streak', 'longest_streak', 180, 100, 0, 0),
    ('365 Day Streak', 'Maintain a 365 day streak', 'longest_streak', 365, 100, 0, 0)
ON CONFLICT (requirement_type, requirement_value) 
DO UPDATE SET 
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    xp_reward = 100,
    coin_reward = 0,
    gem_reward = 0;

-- 5. Update evaluate_achievements with sequential streak milestone enforcement & zero coins
CREATE OR REPLACE FUNCTION public.evaluate_achievements(p_user_id uuid)
RETURNS TABLE(
    id uuid, 
    name text, 
    description text, 
    requirement_type text, 
    requirement_value integer, 
    xp_reward integer, 
    coin_reward integer, 
    gem_reward integer, 
    badge_id uuid, 
    title_item_id uuid, 
    created_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_stats RECORD;
    v_progression RECORD;
    v_new_ach RECORD;
BEGIN
    IF auth.uid() IS DISTINCT FROM p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized'; 
    END IF;

    SELECT * INTO v_stats FROM public.user_stats s WHERE s.user_id = p_user_id;
    SELECT * INTO v_progression FROM public.user_progression p WHERE p.id = p_user_id;

    CREATE TEMP TABLE IF NOT EXISTS tmp_unlocked (
        ach_id UUID, ach_name TEXT, ach_desc TEXT, ach_req_type TEXT, ach_req_val INT,
        ach_xp INT, ach_coins INT, ach_gems INT, ach_badge UUID, ach_title UUID, ach_created TIMESTAMPTZ
    ) ON COMMIT DROP;
    TRUNCATE TABLE tmp_unlocked;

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
            (
                -- Streak milestones: require target streak reached (processed in ascending order via ORDER BY)
                a.requirement_type = 'longest_streak' 
                AND COALESCE(v_stats.longest_streak, 0) >= a.requirement_value
            ) OR
            (a.requirement_type = 'current_level' AND COALESCE(v_progression.current_level, 1) >= a.requirement_value) OR
            (a.requirement_type = 'total_workouts' AND COALESCE(v_stats.total_workouts, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_water_intake' AND COALESCE(v_stats.total_water_intake, 0) >= a.requirement_value)
        )
        ORDER BY a.requirement_type, a.requirement_value ASC
    LOOP
        BEGIN
            INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
            VALUES (p_user_id, v_new_ach.id, now());

            -- Authoritative XP grant with STRICT ZERO COINS and ZERO GEMS
            IF COALESCE(v_new_ach.xp_reward, 0) > 0 THEN
                PERFORM public.grant_xp(
                    p_user_id,
                    COALESCE(v_new_ach.xp_reward, 0),
                    'achievement_unlock',
                    'achievement',
                    v_new_ach.id,
                    'achievement_unlock_' || v_new_ach.id,
                    v_new_ach.name,
                    0, -- 0 Coins
                    0  -- 0 Gems
                );
            END IF;
            
            IF v_new_ach.title_item_id IS NOT NULL THEN
                INSERT INTO public.user_inventory (user_id, item_id, acquired_at)
                VALUES (p_user_id, v_new_ach.title_item_id, now())
                ON CONFLICT DO NOTHING;
            END IF;
            
            INSERT INTO tmp_unlocked VALUES (
                v_new_ach.id, v_new_ach.name, v_new_ach.description, 
                v_new_ach.requirement_type, v_new_ach.requirement_value, 
                v_new_ach.xp_reward, 0, 0, -- Coins and Gems are strictly 0
                v_new_ach.badge_id, v_new_ach.title_item_id, v_new_ach.created_at
            );
        EXCEPTION WHEN unique_violation THEN
            NULL;
        END;
    END LOOP;

    RETURN QUERY 
    SELECT t.ach_id, t.ach_name, t.ach_desc, t.ach_req_type, t.ach_req_val, 
           t.ach_xp, t.ach_coins, t.ach_gems, t.ach_badge, t.ach_title, t.ach_created 
    FROM tmp_unlocked t;
END;
$function$;

-- 6. Update grant_xp: strict 50 XP / 100 XP & 0 Coins on achievements while PRESERVING level-up & rank-up currency awards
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

    -- Anti-farming check for personal tasks
    IF p_source = 'personal_task' AND p_source_id IS NOT NULL THEN
        IF EXISTS (
            SELECT 1 FROM public.rewards_history
            WHERE user_id = p_user_id 
              AND source = 'personal_task' 
              AND source_id = p_source_id 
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
                'reason', 'task_already_rewarded',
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
        v_coins := 0; -- STRICTLY ZERO COINS
        v_gems := 0;  -- STRICTLY ZERO GEMS
        -- Milestone achievements are milestone unlocks and are NOT capped by the 200 XP daily task cap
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
    -- (Level-up Coins and Rank Diamonds are updated exclusively via award_level_and_rank_currencies)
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

        -- Automatic Milestone Reward Evaluation on reaching Level 6+ or Level 20+
        IF v_new_level >= 6 THEN
            PERFORM public.evaluate_level_milestones(p_user_id);
        END IF;

        -- Award Coins (+5 per level) and Rank rewards (+10 per rank)
        v_currency_rewards := public.award_level_and_rank_currencies(p_user_id, v_old_level, v_new_level);
        v_coins_from_levels := (v_currency_rewards->>'coins_awarded')::INT;
        v_diamonds_from_ranks := (v_currency_rewards->>'diamonds_awarded')::INT;
        v_unlocked_ranks := v_currency_rewards->'unlocked_ranks';

        -- Re-fetch current progression balances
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

GRANT EXECUTE ON FUNCTION public.grant_xp TO authenticated, service_role;

COMMIT;
