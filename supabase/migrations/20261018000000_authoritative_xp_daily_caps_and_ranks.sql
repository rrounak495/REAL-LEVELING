-- ==============================================================================
-- MIGRATION: 20261018000000_authoritative_xp_daily_caps_and_ranks.sql
-- PURPOSE: Unified Authoritative XP, Daily Caps (100 XP Challenges, 100 XP / 10 Tasks, 200 XP Global),
--          Formula-Driven Levels & Ranks, Builder's Surprise Milestone & Anti-Farming Security.
-- ==============================================================================

-- 1. REWARDS HISTORY AUDIT SCHEMA EXTENSIONS & INDEXES
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS daily_date DATE;
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS requested_xp INT DEFAULT 0;
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS occurrence_key TEXT;
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.rewards_history ALTER COLUMN occurrence_key DROP NOT NULL;

-- Backfill daily_date and requested_xp for existing records if null
UPDATE public.rewards_history
SET daily_date = (created_at AT TIME ZONE 'UTC')::DATE
WHERE daily_date IS NULL;

UPDATE public.rewards_history
SET requested_xp = COALESCE(xp, 0)
WHERE requested_xp IS NULL OR requested_xp = 0;

-- Performance index for daily cap aggregations
CREATE INDEX IF NOT EXISTS idx_rewards_history_user_daily ON public.rewards_history(user_id, daily_date);
CREATE INDEX IF NOT EXISTS idx_rewards_history_user_source ON public.rewards_history(user_id, source, source_id);

-- Enforce unique occurrence_key per user when occurrence_key is not null
CREATE UNIQUE INDEX IF NOT EXISTS uq_rewards_history_user_occurrence 
ON public.rewards_history(user_id, occurrence_key) 
WHERE occurrence_key IS NOT NULL;


-- 2. SEED AUTHORITATIVE FORMULA-DRIVEN PROGRESSION LEVELS (1 to 200)
-- Formula: xpThresholdForLevel(level) = 100 * (level - 1) + 10 * (level - 1) * (level - 2)
-- XP to advance from level L: 100 + 20 * (L - 1)
DO $$
DECLARE
    lvl INT;
    req_xp INT;
BEGIN
    FOR lvl IN 1..200 LOOP
        req_xp := 100 * (lvl - 1) + 10 * (lvl - 1) * (lvl - 2);
        INSERT INTO public.progression_levels (level, required_total_xp)
        VALUES (lvl, req_xp)
        ON CONFLICT (level) DO UPDATE SET required_total_xp = EXCLUDED.required_total_xp;
    END LOOP;
END;
$$;


-- 3. SEED RANK 2 BUILDER (LEVEL 6) MILESTONE REWARD ITEM IN inventory_items
INSERT INTO public.inventory_items (
    id, name, description, category, rarity, unlock_method, required_level, coin_price, gem_price
) VALUES (
    '71000000-0000-0000-0000-000000000006',
    'Builder''s Surprise Chest',
    'Exclusive supply chest awarded upon achieving Rank 2: Builder (Level 6). Contains foundational training resources.',
    'REWARDS',
    'rare',
    'MilestoneReward',
    6,
    0,
    0
) ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    required_level = EXCLUDED.required_level,
    unlock_method = EXCLUDED.unlock_method;


-- 3b. ENSURE user_milestone_rewards TABLE, CONSTRAINTS & RLS EXIST
CREATE TABLE IF NOT EXISTS public.user_milestone_rewards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    milestone_level INT NOT NULL,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'claimed')),
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_user_milestone UNIQUE (user_id, milestone_level)
);
CREATE INDEX IF NOT EXISTS idx_user_milestone_rewards_user ON public.user_milestone_rewards(user_id);
ALTER TABLE public.user_milestone_rewards ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
          AND tablename = 'user_milestone_rewards' 
          AND policyname = 'Users can view their own milestone rewards'
    ) THEN
        CREATE POLICY "Users can view their own milestone rewards"
        ON public.user_milestone_rewards FOR SELECT
        TO authenticated
        USING (auth.uid() = user_id);
    END IF;
END $$;


-- 4. AUTHORITATIVE evaluate_level_milestones (Level 6 Builder + Level 20 Pool)
CREATE OR REPLACE FUNCTION public.evaluate_level_milestones(p_user_id UUID)
RETURNS TABLE (
    milestone_level INT,
    item_id UUID,
    status TEXT,
    item_name TEXT,
    item_category TEXT,
    item_description TEXT,
    unlocked_at TIMESTAMPTZ,
    claimed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_user_level INT;
    v_already_granted BOOLEAN;
    v_chosen_item RECORD;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Get authoritative user level from user_progression
    SELECT COALESCE(current_level, 1) INTO v_user_level
    FROM public.user_progression
    WHERE id = p_user_id;

    -- A. Check Level 6 Milestone (Rank 2: Builder Surprise)
    IF v_user_level >= 6 THEN
        SELECT EXISTS (
            SELECT 1 FROM public.user_milestone_rewards umr
            WHERE umr.user_id = p_user_id AND umr.milestone_level = 6
        ) INTO v_already_granted;

        IF NOT v_already_granted THEN
            SELECT ii.id, ii.name, ii.category, ii.description INTO v_chosen_item
            FROM public.inventory_items ii
            WHERE ii.required_level = 6 AND ii.unlock_method = 'MilestoneReward'
            LIMIT 1;

            IF v_chosen_item.id IS NOT NULL THEN
                BEGIN
                    INSERT INTO public.user_milestone_rewards (
                        user_id, milestone_level, item_id, status, unlocked_at
                    ) VALUES (
                        p_user_id, 6, v_chosen_item.id, 'available', now()
                    );
                EXCEPTION WHEN unique_violation THEN
                    NULL; -- Concurrency-safe idempotent guard
                END;
            END IF;
        END IF;
    END IF;

    -- B. Check Level 20 Milestone Pool
    IF v_user_level >= 20 THEN
        SELECT EXISTS (
            SELECT 1 FROM public.user_milestone_rewards umr
            WHERE umr.user_id = p_user_id AND umr.milestone_level = 20
        ) INTO v_already_granted;

        IF NOT v_already_granted THEN
            SELECT ii.id, ii.name, ii.category, ii.description INTO v_chosen_item
            FROM public.inventory_items ii
            WHERE ii.required_level = 20 AND ii.unlock_method = 'MilestoneReward'
            ORDER BY random()
            LIMIT 1;

            IF v_chosen_item.id IS NOT NULL THEN
                BEGIN
                    INSERT INTO public.user_milestone_rewards (
                        user_id, milestone_level, item_id, status, unlocked_at
                    ) VALUES (
                        p_user_id, 20, v_chosen_item.id, 'available', now()
                    );
                EXCEPTION WHEN unique_violation THEN
                    NULL;
                END;
            END IF;
        END IF;
    END IF;

    -- Return the user's milestone rewards joined with item details
    RETURN QUERY
    SELECT 
        umr.milestone_level,
        umr.item_id,
        umr.status,
        ii.name,
        ii.category,
        ii.description,
        umr.unlocked_at,
        umr.claimed_at
    FROM public.user_milestone_rewards umr
    JOIN public.inventory_items ii ON ii.id = umr.item_id
    WHERE umr.user_id = p_user_id
    ORDER BY umr.milestone_level ASC;
END;
$$;


-- 5. AUTHORITATIVE generate_daily_missions
-- Exactly 4 compulsory daily challenges totaling exactly 100 XP:
-- 1. Daily Workout: 30 XP (Hard)
-- 2. Deep Work: 26 XP (Challenging)
-- 3. Hydration: 24 XP (Moderate)
-- 4. Mindful Recovery: 20 XP (Easy)
-- Total = 30 + 26 + 24 + 20 = 100 XP
CREATE OR REPLACE FUNCTION public.generate_daily_missions(
    p_user_id UUID,
    p_experience_level TEXT DEFAULT 'BEGINNER'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
    v_count INT;
    v_gym_metadata JSONB;
BEGIN
    -- Determine user's local day based on profile timezone
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz 
    FROM public.profiles 
    WHERE id = p_user_id;

    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;

    v_today := (now() AT TIME ZONE v_profile_tz)::DATE;

    -- Idempotency check: Have we generated the 4 system missions for this user today?
    SELECT count(*) INTO v_count
    FROM public.user_missions
    WHERE user_id = p_user_id 
      AND mission_type = 'system'
      AND (created_at AT TIME ZONE v_profile_tz)::DATE = v_today;

    IF v_count >= 4 THEN
        RETURN; -- Daily challenges remain stable, reopening app will not recreate or reset
    END IF;

    -- Tailor gym metadata based on experience level
    IF p_experience_level ILIKE 'advanced' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "40 reps", "xp": 10}, {"name": "Sit-ups", "reps": "50 reps", "xp": 10}, {"name": "Squats", "reps": "50 reps", "xp": 10}]}'::jsonb;
    ELSIF p_experience_level ILIKE 'intermediate' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "20 reps", "xp": 10}, {"name": "Sit-ups", "reps": "25 reps", "xp": 10}, {"name": "Squats", "reps": "30 reps", "xp": 10}]}'::jsonb;
    ELSE
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "10 reps", "xp": 10}, {"name": "Sit-ups", "reps": "10 reps", "xp": 10}, {"name": "Squats", "reps": "20 reps", "xp": 10}]}'::jsonb;
    END IF;

    -- Insert exactly 4 compulsory challenges (Total = 100 XP)
    INSERT INTO public.user_missions (
        user_id, title, description, category, mission_type, difficulty, rarity, xp_reward, coin_reward, required_count, current_progress, is_completed, expires_at, metadata, created_at
    ) VALUES 
    (
        p_user_id, 'Daily Workout', 'Complete your daily workout session.', 'FITNESS', 'system', 'Hard', 'common', 30, 15, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        v_gym_metadata,
        now()
    ),
    (
        p_user_id, 'Deep Work', 'Focus on your most important cognitive task for 60 minutes.', 'WORK', 'system', 'Challenging', 'common', 26, 12, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    ),
    (
        p_user_id, 'Hydration', 'Drink 3 liters of water throughout the day.', 'HEALTH', 'system', 'Moderate', 'common', 24, 10, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    ),
    (
        p_user_id, 'Mindful Recovery', 'Perform 15 minutes of guided mindfulness or mobility recovery.', 'RECOVERY', 'system', 'Easy', 'common', 20, 8, 1, 0, false,
        ((v_today + INTERVAL '1 day')::TIMESTAMP AT TIME ZONE v_profile_tz),
        '{}'::jsonb,
        now()
    );
END;
$$;


-- 6. AUTHORITATIVE grant_xp WITH ATOMIC ROW LOCKING & DUAL DAILY CAPS
-- Global Cap: 200 XP
-- Challenges Cap: 100 XP
-- Custom Tasks Cap: 100 XP (max 10 eligible tasks × 10 XP)
DROP FUNCTION IF EXISTS public.grant_xp(UUID, INT, TEXT, TEXT, UUID, TEXT);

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
    v_coins INT := COALESCE(p_coins, 0);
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
BEGIN
    -- Authorization check
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot grant XP to another user';
    END IF;

    -- Resolve user timezone and daily date bucket
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

    -- Ensure user_progression row exists and take exclusive row lock
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems)
    VALUES (p_user_id, 0, 1, 0, 0)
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
                'xp_granted', 0,
                'requested_xp', v_requested_xp,
                'coins_granted', 0,
                'gems_granted', 0,
                'current_level', COALESCE(v_progression.current_level, 1),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'daily_xp_awarded', v_today_total_xp,
                'capped', (v_today_total_xp >= 200)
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
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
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
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'daily_xp_awarded', v_today_total_xp
            );
        END IF;
    END IF;

    -- Calculate current daily totals within the user's local date bucket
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
    IF p_source = 'personal_task' THEN
        -- Every custom task completion is strictly 10 XP
        v_requested_xp := 10;
        v_coins := 5;
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_desc := COALESCE(v_mission.title, 'Custom Task Completed');
            END IF;
        END IF;

        v_custom_remaining := GREATEST(0, 100 - v_today_custom_xp);

        -- Eligible for XP only if under 10 custom tasks completed today AND under 100 XP custom cap AND under 200 XP global cap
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
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_requested_xp := COALESCE(v_mission.xp_reward, v_requested_xp);
                v_coins := COALESCE(v_mission.coin_reward, 10);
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
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_achievement FROM public.achievements WHERE id = p_source_id;
            IF FOUND THEN
                v_requested_xp := COALESCE(v_achievement.xp_reward, 0);
                v_coins := COALESCE(v_achievement.coin_reward, 0);
                v_gems := COALESCE(v_achievement.gem_reward, 0);
                v_desc := COALESCE(v_achievement.name, 'Achievement Unlocked');
            END IF;
        END IF;
        v_actual_xp := LEAST(v_requested_xp, v_global_remaining);

    ELSE
        -- Fallback / other system events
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

    IF (v_today_total_xp + v_actual_xp) >= 200 THEN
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

        -- Automatic Milestone Reward Evaluation on reaching Level 6+ or Level 20+
        IF v_new_level >= 6 THEN
            PERFORM public.evaluate_level_milestones(p_user_id);
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_actual_xp,
        'requested_xp', v_requested_xp,
        'coins_granted', v_coins,
        'gems_granted', v_gems,
        'old_level', v_old_level,
        'current_level', v_new_level,
        'leveled_up', v_leveled_up,
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_gems', v_progression.gems,
        'daily_xp_awarded', v_today_total_xp + v_actual_xp,
        'capped', v_capped,
        'daily_date', v_daily_date
    );
END;
$$;


-- 6b. AUTHORITATIVE evaluate_achievements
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
    title_item_id UUID, 
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_stats RECORD;
    v_progression RECORD;
    v_new_ach RECORD;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN 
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
            (a.requirement_type = 'longest_streak' AND COALESCE(v_stats.longest_streak, 0) >= a.requirement_value) OR
            (a.requirement_type = 'current_level' AND COALESCE(v_progression.current_level, 1) >= a.requirement_value) OR
            (a.requirement_type = 'total_workouts' AND COALESCE(v_stats.total_workouts, 0) >= a.requirement_value) OR
            (a.requirement_type = 'total_water_intake' AND COALESCE(v_stats.total_water_intake, 0) >= a.requirement_value)
        )
    LOOP
        BEGIN
            INSERT INTO public.user_achievements (user_id, achievement_id, unlocked_at)
            VALUES (p_user_id, v_new_ach.id, now());

            IF COALESCE(v_new_ach.xp_reward, 0) > 0 OR COALESCE(v_new_ach.coin_reward, 0) > 0 OR COALESCE(v_new_ach.gem_reward, 0) > 0 THEN
                PERFORM public.grant_xp(
                    p_user_id,
                    COALESCE(v_new_ach.xp_reward, 0),
                    'achievement_unlock',
                    'achievement',
                    v_new_ach.id,
                    'achievement_unlock_' || v_new_ach.id,
                    v_new_ach.name,
                    COALESCE(v_new_ach.coin_reward, 0),
                    COALESCE(v_new_ach.gem_reward, 0)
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
                v_new_ach.xp_reward, v_new_ach.coin_reward, v_new_ach.gem_reward, 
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
$$;


-- 7. AUTHORITATIVE complete_mission RPC
-- Routes through grant_xp, removes 300 XP bonus, enforces single-claim & anti-farming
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
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized: Caller cannot complete mission for another user'; 
    END IF;

    -- Resolve user timezone and daily date
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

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

    -- Securely update fitness stats
    INSERT INTO public.user_stats (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1,
        total_pushups = total_pushups + (CASE WHEN v_mission.title ILIKE '%push%up%' OR v_mission.title ILIKE '%pushup%' THEN v_extracted_reps ELSE 0 END),
        total_squats = total_squats + (CASE WHEN v_mission.title ILIKE '%squat%' THEN v_extracted_reps ELSE 0 END),
        total_running_distance = total_running_distance + (CASE WHEN v_mission.title ILIKE '%run%' THEN v_extracted_reps ELSE 0 END),
        total_water_intake = total_water_intake + (CASE WHEN v_mission.title ILIKE '%water%' THEN v_extracted_reps ELSE 0 END),
        total_cardio_sessions = total_cardio_sessions + (CASE WHEN v_mission.category = 'CARDIO' THEN 1 ELSE 0 END),
        total_stretch_sessions = total_stretch_sessions + (CASE WHEN v_mission.category = 'MOBILITY' OR v_mission.title ILIKE '%stretch%' THEN 1 ELSE 0 END),
        total_sleep_days = total_sleep_days + (CASE WHEN v_mission.category = 'RECOVERY' OR v_mission.title ILIKE '%sleep%' THEN 1 ELSE 0 END)
    WHERE user_id = p_user_id;

    -- Update daily progress score
    PERFORM public.add_daily_progress(p_user_id, 10);

    -- Record daily activity for streak
    v_streak_result := public.record_daily_activity(p_user_id);
    v_streak := (v_streak_result->>'current_streak')::int;
    v_is_new_day := (v_streak_result->>'is_new_day')::boolean;

    -- Grant XP authoritatively through unified grant_xp service
    IF v_mission.mission_type = 'personal' THEN
        v_source := 'personal_task';
        v_occurrence_key := 'task_' || p_mission_id::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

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

    -- Evaluate achievements atomically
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
        'streak_bonus_xp', 0,
        'perfect_day_awarded', false,
        'perfect_day_bonus_xp', 0,
        'perfect_day_bonus_gems', 0,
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
        'capped', COALESCE((v_mission_result->>'capped')::boolean, false)
    );
END;
$$;


-- 8. TRIGGER TO SANITIZE PERSONAL TASK INSERT & PROTECT MISSION UPDATES
CREATE OR REPLACE FUNCTION public.protect_user_missions_system_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.is_completed := false;
        IF NEW.mission_type = 'personal' THEN
            NEW.xp_reward := 10; -- Authoritative: 10 XP per custom task
            NEW.coin_reward := 5;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        IF current_user IN ('authenticated', 'anon') THEN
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


-- 9. AUTHORITATIVE get_user_global_rank (Rank Derived Strictly From Current Level)
-- R1 Starter: 1–5, R2 Builder: 6–15, R3 Grinder: 16–30, R4 Achiever: 31–50,
-- R5 Advanced: 51–75, R6 Elite: 76–105, R7 Master: 106–150, R8 Legend: 151+
CREATE OR REPLACE FUNCTION public.get_user_global_rank(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_users INT;
    v_user_xp INT;
    v_user_level INT;
    v_rank INT;
    v_percentile NUMERIC;
    v_tier TEXT;
    v_rank_code TEXT;
BEGIN
    -- Get user XP and authoritative level
    SELECT total_xp, COALESCE(current_level, 1) 
    INTO v_user_xp, v_user_level 
    FROM public.user_progression 
    WHERE id = p_user_id;
    
    IF v_user_xp IS NULL THEN
        RETURN jsonb_build_object('rank', 0, 'tier', 'UNSTARTED', 'rank_code', 'R0', 'percentile', 0, 'level', 1);
    END IF;

    -- Count total users (for percentile)
    SELECT count(*) INTO v_total_users FROM public.user_progression;

    -- Calculate Rank (Count users with strictly more XP, + 1)
    SELECT count(*) + 1 INTO v_rank FROM public.user_progression WHERE total_xp > v_user_xp;

    -- Calculate Percentile
    IF v_total_users <= 1 THEN
        v_percentile := 100.0;
    ELSE
        v_percentile := ((v_total_users - v_rank)::NUMERIC / v_total_users::NUMERIC) * 100.0;
    END IF;

    -- Derive Canonical Rank Tier & Code strictly from authoritative current_level:
    IF v_user_level >= 151 THEN
        v_tier := 'LEGEND';
        v_rank_code := 'R8';
    ELSIF v_user_level >= 106 THEN
        v_tier := 'MASTER';
        v_rank_code := 'R7';
    ELSIF v_user_level >= 76 THEN
        v_tier := 'ELITE';
        v_rank_code := 'R6';
    ELSIF v_user_level >= 51 THEN
        v_tier := 'ADVANCED';
        v_rank_code := 'R5';
    ELSIF v_user_level >= 31 THEN
        v_tier := 'ACHIEVER';
        v_rank_code := 'R4';
    ELSIF v_user_level >= 16 THEN
        v_tier := 'GRINDER';
        v_rank_code := 'R3';
    ELSIF v_user_level >= 6 THEN
        v_tier := 'BUILDER';
        v_rank_code := 'R2';
    ELSIF v_user_level >= 1 THEN
        v_tier := 'STARTER';
        v_rank_code := 'R1';
    ELSE
        v_tier := 'UNSTARTED';
        v_rank_code := 'R0';
    END IF;

    RETURN jsonb_build_object(
        'rank', v_rank,
        'percentile', ROUND(v_percentile, 2),
        'tier', v_tier,
        'rank_code', v_rank_code,
        'level', v_user_level
    );
END;
$$;
