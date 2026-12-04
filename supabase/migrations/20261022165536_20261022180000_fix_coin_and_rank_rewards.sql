-- ==============================================================================
-- MIGRATION: 20261022180000_fix_coin_and_rank_rewards.sql
-- PURPOSE: Fix Real Leveling Coin & Rank Reward System (Backend-Enforced)
--
-- CORE RULES ENFORCED:
-- 1. Coins: Exactly +5 Coins for every genuinely advanced level after Level 1.
--    - Starting at Level 1 with 0 level-up Coins.
--    - Cumulative formula: (current_level - 1) * 5.
-- 2. Completing mandatory tasks, daily missions, or multiple tasks within the same
--    level must NOT grant additional level-up coins (nor task-completion coins).
-- 3. Diamonds: Exactly +10 Diamonds once when each rank R1–R7 is first unlocked:
--    - R1 Starter: 10 Diamonds on explicit claim via claim_rank_reward (never silently on creation)
--    - R2–R7: 10 Diamonds once upon crossing respective level boundaries (6, 16, 31, 51, 76, 106)
--    - R8 Legend: 10 Diamonds upon reaching Level 151
-- 4. Rank progression must NEVER grant extra coins.
-- 5. Strict Idempotency & Concurrency: Unique ledger keys per user and level/rank.
-- 6. Strict Immutability: Spending currency modifies only balance, never XP/level/rank.
-- 7. Security Hardening: Revoke direct mutations on currency_ledger and user_progression
--    from public/authenticated/anon. Balances can only be changed via authoritative RPCs.
-- ==============================================================================

-- 1. HARDEN TABLE PERMISSIONS
REVOKE INSERT, UPDATE, DELETE ON public.currency_ledger FROM public, authenticated, anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_progression FROM public, authenticated, anon;
GRANT SELECT ON public.currency_ledger TO authenticated;
GRANT SELECT ON public.user_progression TO authenticated;


-- 2. CORE LEVEL & RANK CURRENCY AWARD FUNCTION
CREATE OR REPLACE FUNCTION public.award_level_and_rank_currencies(
    p_user_id UUID,
    p_old_level INT,
    p_new_level INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_lvl INT;
    v_coins_awarded INT := 0;
    v_diamonds_awarded INT := 0;
    v_unlocked_ranks JSONB := '[]'::jsonb;
    v_curr_coins INT;
    v_curr_diamonds INT;
    v_coin_key TEXT;
    v_diamond_key TEXT;
    v_rank_code TEXT;
    v_rank_name TEXT;
BEGIN
    -- Strict authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot award currencies to another user';
    END IF;

    -- Guard: only process if level genuinely increased
    IF p_new_level <= p_old_level THEN
        SELECT coins, diamonds INTO v_curr_coins, v_curr_diamonds
        FROM public.user_progression WHERE id = p_user_id;

        RETURN jsonb_build_object(
            'coins_awarded', 0,
            'diamonds_awarded', 0,
            'unlocked_ranks', '[]'::jsonb,
            'new_coins', COALESCE(v_curr_coins, 0),
            'new_diamonds', COALESCE(v_curr_diamonds, 0)
        );
    END IF;

    -- Lock progression row exclusively
    SELECT coins, diamonds INTO v_curr_coins, v_curr_diamonds
    FROM public.user_progression 
    WHERE id = p_user_id 
    FOR UPDATE;

    v_curr_coins := COALESCE(v_curr_coins, 0);
    v_curr_diamonds := COALESCE(v_curr_diamonds, 0);

    -- Loop through every genuinely crossed level
    FOR v_lvl IN (p_old_level + 1)..p_new_level LOOP
        -- -------------------------------------------------------------
        -- A. LEVEL-UP COINS: Exactly 5 Coins for every level reached after Level 1
        -- (Level 1 starting the game grants 0 coins)
        -- -------------------------------------------------------------
        IF v_lvl > 1 THEN
            v_coin_key := 'level_coins_' || p_user_id || '_' || v_lvl;

            IF NOT EXISTS (
                SELECT 1 FROM public.currency_ledger 
                WHERE user_id = p_user_id AND idempotency_key = v_coin_key
            ) THEN
                v_curr_coins := v_curr_coins + 5;
                v_coins_awarded := v_coins_awarded + 5;

                INSERT INTO public.currency_ledger (
                    user_id,
                    currency_type,
                    amount,
                    balance_after,
                    source,
                    source_id,
                    idempotency_key,
                    description,
                    metadata
                ) VALUES (
                    p_user_id,
                    'COINS',
                    5,
                    v_curr_coins,
                    'level_up',
                    v_lvl::TEXT,
                    v_coin_key,
                    'Level ' || v_lvl || ' reached reward (+5 Coins)',
                    jsonb_build_object('level', v_lvl)
                );
            END IF;
        END IF;

        -- -------------------------------------------------------------
        -- B. RANK-UP DIAMONDS: Exactly 10 Diamonds on first unlock of ranks R2–R8
        -- (R1 Starter is claimed explicitly via claim_rank_reward; R8 Legend is awarded at Level 151)
        -- NEVER awards coins for rank progression!
        -- -------------------------------------------------------------
        v_rank_code := NULL;
        v_rank_name := NULL;

        CASE v_lvl
            WHEN 6   THEN v_rank_code := 'R2'; v_rank_name := 'Builder';
            WHEN 16  THEN v_rank_code := 'R3'; v_rank_name := 'Grinder';
            WHEN 31  THEN v_rank_code := 'R4'; v_rank_name := 'Achiever';
            WHEN 51  THEN v_rank_code := 'R5'; v_rank_name := 'Advanced';
            WHEN 76  THEN v_rank_code := 'R6'; v_rank_name := 'Elite';
            WHEN 106 THEN v_rank_code := 'R7'; v_rank_name := 'Master';
            WHEN 151 THEN v_rank_code := 'R8'; v_rank_name := 'Legend';
            ELSE
                v_rank_code := NULL;
        END CASE;

        IF v_rank_code IS NOT NULL THEN
            v_diamond_key := 'rank_diamonds_' || p_user_id || '_' || v_rank_code;

            IF NOT EXISTS (
                SELECT 1 FROM public.currency_ledger 
                WHERE user_id = p_user_id AND idempotency_key = v_diamond_key
            ) THEN
                v_curr_diamonds := v_curr_diamonds + 10;
                v_diamonds_awarded := v_diamonds_awarded + 10;

                INSERT INTO public.currency_ledger (
                    user_id,
                    currency_type,
                    amount,
                    balance_after,
                    source,
                    source_id,
                    idempotency_key,
                    description,
                    metadata
                ) VALUES (
                    p_user_id,
                    'DIAMONDS',
                    10,
                    v_curr_diamonds,
                    'rank_up',
                    v_rank_code,
                    v_diamond_key,
                    'Rank ' || v_rank_name || ' (' || v_rank_code || ') first unlock reward (+10 Diamonds)',
                    jsonb_build_object('rank_code', v_rank_code, 'rank_name', v_rank_name, 'level', v_lvl)
                );

                v_unlocked_ranks := v_unlocked_ranks || jsonb_build_object(
                    'rank_code', v_rank_code,
                    'rank_name', v_rank_name,
                    'level', v_lvl,
                    'diamonds_awarded', 10
                );
            END IF;
        END IF;
    END LOOP;

    -- Update progression balances atomically (Coins and Diamonds only)
    UPDATE public.user_progression
    SET coins = v_curr_coins,
        diamonds = v_curr_diamonds,
        updated_at = now()
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'coins_awarded', v_coins_awarded,
        'diamonds_awarded', v_diamonds_awarded,
        'unlocked_ranks', v_unlocked_ranks,
        'new_coins', v_curr_coins,
        'new_diamonds', v_curr_diamonds
    );
END;
$$;

-- Secure internal procedure from direct external RPC invocations
REVOKE EXECUTE ON FUNCTION public.award_level_and_rank_currencies(UUID, INT, INT) FROM public, authenticated, anon;


-- 3. RECREATE grant_xp WITH ZERO COINS FOR TASKS/MISSIONS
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

        -- Award Coins (+5 per level) and Diamonds (+10 per rank R2-R8)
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


-- 4. RECREATE complete_mission WITH CORRECT COIN & LEVEL-UP FORWARDING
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

    -- Grant XP authoritatively with dual caps (STRICT: 0 coins for task/mission completion)
    v_mission_result := public.grant_xp(
        p_user_id, 
        v_mission.xp_reward, 
        'xp', 
        v_source, 
        p_mission_id, 
        v_occurrence_key,
        v_mission.title,
        0, -- Zero coins for mission completion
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

GRANT EXECUTE ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) TO authenticated, service_role;


-- 5. ZERO OUT coin_reward IN MISSION CATALOG & ACTIVE MISSIONS
UPDATE public.challenge_mission_catalog SET coin_reward = 0 WHERE coin_reward > 0;
UPDATE public.user_missions SET coin_reward = 0 WHERE coin_reward > 0;


-- 6. SAFE RECONCILIATION HELPER FUNCTION
-- Reconciles excess coins awarded from the historical task coin bug.
-- Preserves all legitimate level-up coins ((level-1)*5), legitimate achievement coins,
-- and historical daily-completion rewards. Deducts only confirmed erroneous task coins.
CREATE OR REPLACE FUNCTION public.reconcile_currency_rewards()
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    old_coins INT,
    new_coins INT,
    coins_adjusted INT,
    status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    u RECORD;
    v_task_coins INT;
    v_legit_level_coins INT;
    v_target_coins INT;
    v_diff INT;
    v_lvl INT;
    v_coin_key TEXT;
    v_username TEXT;
BEGIN
    -- Only service_role or admin can run reconciliation
    IF auth.role() = 'authenticated' AND auth.jwt()->>'role' != 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized: Only service_role can run currency reconciliation';
    END IF;

    FOR u IN 
        SELECT id, current_level, coins 
        FROM public.user_progression 
        FOR UPDATE
    LOOP
        SELECT COALESCE(p.username, 'unnamed') INTO v_username FROM public.profiles p WHERE p.id = u.id;

        -- 0. Check if user reconciliation was already applied (idempotency guard)
        IF EXISTS (
            SELECT 1 FROM public.currency_ledger 
            WHERE currency_ledger.user_id = u.id 
              AND currency_ledger.idempotency_key = 'reconcile_task_coins_' || u.id || '_20261022'
        ) THEN
            user_id := u.id;
            username := v_username;
            old_coins := u.coins;
            new_coins := u.coins;
            coins_adjusted := 0;
            status := 'already_reconciled';
            RETURN NEXT;
            CONTINUE;
        END IF;

        -- 1. Backfill currency_ledger records for legitimate levels reached (level > 1)
        IF u.current_level > 1 THEN
            FOR v_lvl IN 2..u.current_level LOOP
                v_coin_key := 'level_coins_' || u.id || '_' || v_lvl;
                IF NOT EXISTS (
                    SELECT 1 FROM public.currency_ledger 
                    WHERE currency_ledger.user_id = u.id AND idempotency_key = v_coin_key
                ) THEN
                    INSERT INTO public.currency_ledger (
                        user_id, currency_type, amount, balance_after,
                        source, source_id, idempotency_key, description, metadata
                    ) VALUES (
                        u.id, 'COINS', 5, (v_lvl - 1) * 5,
                        'level_up', v_lvl::TEXT, v_coin_key,
                        'Level ' || v_lvl || ' reached reward (+5 Coins)',
                        jsonb_build_object('level', v_lvl, 'reconciled', true)
                    );
                END IF;
            END LOOP;
        END IF;

        -- 2. Calculate erroneous coins granted by task/challenge bugs
        SELECT COALESCE(SUM(rh.coins), 0) INTO v_task_coins
        FROM public.rewards_history rh
        WHERE rh.user_id = u.id 
          AND rh.source IN ('personal_task', 'daily_challenge', 'mission')
          AND rh.coins > 0;

        -- 3. Determine target balance:
        -- Deduct only confirmed erroneous task coins.
        -- Ensure user receives at least their legitimate level coins ((current_level - 1) * 5).
        v_legit_level_coins := GREATEST(0, (u.current_level - 1) * 5);

        IF v_task_coins > 0 THEN
            v_target_coins := GREATEST(v_legit_level_coins, u.coins - v_task_coins);
        ELSE
            -- No task coins: keep current balance intact (preserves legacy seed / achievements / completions)
            v_target_coins := u.coins;
        END IF;

        -- 4. Apply adjustment if target differs from current
        IF u.coins != v_target_coins THEN
            v_diff := v_target_coins - u.coins;

            UPDATE public.user_progression
            SET coins = v_target_coins,
                updated_at = now()
            WHERE public.user_progression.id = u.id;

            INSERT INTO public.currency_ledger (
                user_id, currency_type, amount, balance_after,
                source, source_id, idempotency_key, description, metadata
            ) VALUES (
                u.id, 'COINS', v_diff, v_target_coins,
                'admin_adjustment', 'task_coins_reconciliation',
                'reconcile_task_coins_' || u.id || '_20261022',
                CASE 
                    WHEN v_diff < 0 THEN 'Reconciled ' || ABS(v_diff) || ' erroneous task completion coins'
                    ELSE 'Backfilled ' || v_diff || ' missing level-up coins'
                END,
                jsonb_build_object('coins_adjusted', v_diff, 'target_coins', v_target_coins, 'task_coins_detected', v_task_coins)
            );

            user_id := u.id;
            username := v_username;
            old_coins := u.coins;
            new_coins := v_target_coins;
            coins_adjusted := v_diff;
            status := 'reconciled';
            RETURN NEXT;
        ELSE
            user_id := u.id;
            username := v_username;
            old_coins := u.coins;
            new_coins := u.coins;
            coins_adjusted := 0;
            status := 'unmodified';
            RETURN NEXT;
        END IF;
    END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reconcile_currency_rewards() FROM public, authenticated, anon;
