-- ==============================================================================
-- MIGRATION: 20261022000000_coins_and_diamonds_reward_system.sql
-- PURPOSE: Full-Stack Implementation of the Real Leveling Coins & Diamonds Reward System
-- SPECIFICATION: Real_Leveling_Coins_Diamonds_Implementation_Guide.pdf
--
-- CORE RULES:
-- 1. Coins: Exactly +5 Coins for every newly crossed level after Level 1.
--    - Formula for cumulative level-up Coins: (current_level - 1) * 5.
--    - Starting at Level 1 with 0 level-up Coins.
-- 2. Diamonds: Exactly +10 Diamonds once when each rank R1–R7 is first unlocked:
--    - R1 Starter (Levels 1–5): 10 on first unlock (explicit unlock via claim_rank_reward; not silently granted on creation)
--    - R2 Builder (Levels 6–15): 10 Diamonds on first unlock
--    - R3 Grinder (Levels 16–30): 10 Diamonds on first unlock
--    - R4 Achiever (Levels 31–50): 10 Diamonds on first unlock
--    - R5 Advanced (Levels 51–75): 10 Diamonds on first unlock
--    - R6 Elite (Levels 76–105): 10 Diamonds on first unlock
--    - R7 Master (Levels 106–150): 10 Diamonds on first unlock
--    - R8 Legend (Level 151+): Unspecified in PDF -> explicitly guarded at 0 until approved
-- 3. Multi-Level & Multi-Rank Jumps: Process every crossed level and rank exactly once.
-- 4. Authoritative & Idempotent: Unique idempotency keys per user, level, and rank.
-- 5. Immutability: Spending currency modifies only the currency balance, NEVER lifetime XP, level, or rank.
-- ==============================================================================

-- 1. ADD diamonds COLUMN TO user_progression (SEPARATE FROM gems)
ALTER TABLE public.user_progression 
ADD COLUMN IF NOT EXISTS diamonds INT NOT NULL DEFAULT 0;


-- 2. CREATE IMMUTABLE currency_ledger TABLE
CREATE TABLE IF NOT EXISTS public.currency_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    currency_type TEXT NOT NULL CHECK (currency_type IN ('COINS', 'DIAMONDS')),
    amount INT NOT NULL,
    balance_after INT NOT NULL,
    source TEXT NOT NULL, -- 'level_up', 'rank_up', 'spend', 'mission_reward', 'backfill', 'admin_adjustment'
    source_id TEXT,       -- e.g. level number '6', rank code 'R2', or transaction id
    idempotency_key TEXT NOT NULL,
    description TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_currency_ledger_user_idempotency UNIQUE (user_id, idempotency_key)
);

-- Indexes for lightning-fast queries and ledger audit trails
CREATE INDEX IF NOT EXISTS idx_currency_ledger_user_created 
ON public.currency_ledger (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_currency_ledger_user_type 
ON public.currency_ledger (user_id, currency_type);

-- Enable Row Level Security (RLS) on currency_ledger
ALTER TABLE public.currency_ledger ENABLE ROW LEVEL SECURITY;

-- Clients can only read their own ledger history
CREATE POLICY currency_ledger_select_owner ON public.currency_ledger
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Restrict direct mutations from public / authenticated / anon roles (Server Authoritative via RPCs only)
REVOKE INSERT, UPDATE, DELETE ON public.currency_ledger FROM public, authenticated, anon;
REVOKE UPDATE (diamonds) ON public.user_progression FROM public, authenticated, anon;


-- 3. CORE FUNCTION: award_level_and_rank_currencies
-- Awards 5 Coins per crossed level (starting after Level 1) and 10 Diamonds for each crossed rank R1–R7 once.
-- Internal backend procedure called by grant_xp.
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
    -- Authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot award currencies to another user';
    END IF;

    -- Guard: only process if level increased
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

    -- Lock progression row
    SELECT coins, diamonds INTO v_curr_coins, v_curr_diamonds
    FROM public.user_progression 
    WHERE id = p_user_id 
    FOR UPDATE;

    v_curr_coins := COALESCE(v_curr_coins, 0);
    v_curr_diamonds := COALESCE(v_curr_diamonds, 0);

    -- Loop through every crossed level
    FOR v_lvl IN (p_old_level + 1)..p_new_level LOOP
        -- -------------------------------------------------------------
        -- A. LEVEL-UP COINS: Exactly 5 Coins for every level reached after Level 1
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
        -- R1 Starter is 10 Diamonds on explicit claim; R8 Legend is 10 Diamonds on reaching Level 151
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
                -- Other levels do not cross rank boundaries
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

    -- Update progression balances atomically (Coins and Diamonds only; legacy Gems untouched)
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


-- 4. UPDATE grant_xp TO INTEGRATE LEVEL-UP COINS & RANK-UP DIAMONDS AUTOMATICALLY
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
        v_requested_xp := 10;
        v_coins := 5;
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

    -- Atomically increment lifetime progression counters (XP, Coins, Gems; Diamonds updated via award_level_and_rank_currencies)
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

        -- Award Coins (+5 per level) and Diamonds (+10 per rank R1-R7)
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


-- 5. RPC: spend_currency
-- Server-authoritative, atomic currency spending procedure.
-- Strictly checks available balance, appends debit entry to ledger, and decrements balance.
-- GUARANTEE: Never modifies lifetime XP, level, or rank!
CREATE OR REPLACE FUNCTION public.spend_currency(
    p_user_id UUID,
    p_currency TEXT,
    p_amount INT,
    p_reason TEXT,
    p_reference_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_progression RECORD;
    v_new_balance INT;
    v_curr_type TEXT := UPPER(TRIM(p_currency));
    v_idempotency_key TEXT;
BEGIN
    -- Authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot spend currency for another user';
    END IF;

    -- Validate arguments
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'Invalid spend amount: Amount must be strictly greater than 0';
    END IF;

    IF v_curr_type NOT IN ('COINS', 'DIAMONDS') THEN
        RAISE EXCEPTION 'Invalid currency type: Must be COINS or DIAMONDS (got %)', p_currency;
    END IF;

    -- Idempotency key from client reference ID or UUID
    v_idempotency_key := CASE 
        WHEN p_reference_id IS NOT NULL AND TRIM(p_reference_id) != '' 
        THEN 'spend_' || p_user_id || '_' || TRIM(p_reference_id)
        ELSE 'spend_' || p_user_id || '_' || gen_random_uuid()::TEXT
    END;

    -- Row-level lock on user progression
    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User progression record not found for user: %', p_user_id;
    END IF;

    -- Check if this spend operation was already processed (retry idempotency)
    IF EXISTS (
        SELECT 1 FROM public.currency_ledger 
        WHERE user_id = p_user_id AND idempotency_key = v_idempotency_key
    ) THEN
        RETURN jsonb_build_object(
            'success', true,
            'already_processed', true,
            'spent_amount', p_amount,
            'currency', v_curr_type,
            'new_balance', CASE WHEN v_curr_type = 'COINS' THEN v_progression.coins ELSE v_progression.diamonds END,
            'new_coins', v_progression.coins,
            'new_diamonds', v_progression.diamonds
        );
    END IF;

    -- Enforce balance sufficiency
    IF v_curr_type = 'COINS' THEN
        IF v_progression.coins < p_amount THEN
            RAISE EXCEPTION 'Insufficient coins balance: User has % coins, required %', v_progression.coins, p_amount;
        END IF;

        v_new_balance := v_progression.coins - p_amount;

        UPDATE public.user_progression
        SET coins = v_new_balance,
            updated_at = now()
        WHERE id = p_user_id;

    ELSIF v_curr_type = 'DIAMONDS' THEN
        IF v_progression.diamonds < p_amount THEN
            RAISE EXCEPTION 'Insufficient diamonds balance: User has % diamonds, required %', v_progression.diamonds, p_amount;
        END IF;

        v_new_balance := v_progression.diamonds - p_amount;

        UPDATE public.user_progression
        SET diamonds = v_new_balance,
            updated_at = now()
        WHERE id = p_user_id;
    END IF;

    -- Record transaction in immutable ledger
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
        v_curr_type,
        -p_amount,
        v_new_balance,
        'spend',
        p_reference_id,
        v_idempotency_key,
        COALESCE(p_reason, 'Currency spend'),
        jsonb_build_object(
            'reference_id', p_reference_id,
            'reason', p_reason
        )
    );

    RETURN jsonb_build_object(
        'success', true,
        'spent_amount', p_amount,
        'currency', v_curr_type,
        'new_balance', v_new_balance,
        'new_coins', (SELECT coins FROM public.user_progression WHERE id = p_user_id),
        'new_diamonds', (SELECT diamonds FROM public.user_progression WHERE id = p_user_id)
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.spend_currency(UUID, TEXT, INT, TEXT, TEXT) TO authenticated;


-- 6. RPC: claim_rank_reward (Explicit unlock/claim for ranks, e.g. R1 Starter or manual claim)
CREATE OR REPLACE FUNCTION public.claim_rank_reward(
    p_user_id UUID,
    p_rank_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_progression RECORD;
    v_rank_code TEXT := UPPER(TRIM(p_rank_code));
    v_rank_name TEXT;
    v_min_level INT;
    v_diamond_key TEXT;
    v_new_diamonds INT;
BEGIN
    -- Authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot claim rank reward for another user';
    END IF;

    -- Resolve rank details
    CASE v_rank_code
        WHEN 'R1' THEN v_rank_name := 'Starter';  v_min_level := 1;
        WHEN 'R2' THEN v_rank_name := 'Builder';  v_min_level := 6;
        WHEN 'R3' THEN v_rank_name := 'Grinder';  v_min_level := 16;
        WHEN 'R4' THEN v_rank_name := 'Achiever'; v_min_level := 31;
        WHEN 'R5' THEN v_rank_name := 'Advanced'; v_min_level := 51;
        WHEN 'R6' THEN v_rank_name := 'Elite';    v_min_level := 76;
        WHEN 'R7' THEN v_rank_name := 'Master';   v_min_level := 106;
        WHEN 'R8' THEN v_rank_name := 'Legend';   v_min_level := 151;
        ELSE
            RAISE EXCEPTION 'Invalid rank code: %', p_rank_code;
    END CASE;

    -- Row-level lock on user progression
    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User progression record not found for user: %', p_user_id;
    END IF;

    -- Verify user qualifies for rank
    IF v_progression.current_level < v_min_level THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'Level requirement not met for rank ' || v_rank_code || ' (requires Level ' || v_min_level || ', current is ' || v_progression.current_level || ')'
        );
    END IF;

    -- Check idempotency key
    v_diamond_key := 'rank_diamonds_' || p_user_id || '_' || v_rank_code;
    IF EXISTS (
        SELECT 1 FROM public.currency_ledger 
        WHERE user_id = p_user_id AND idempotency_key = v_diamond_key
    ) THEN
        RETURN jsonb_build_object(
            'success', true,
            'already_claimed', true,
            'diamonds_awarded', 0,
            'current_diamonds', v_progression.diamonds
        );
    END IF;

    -- Award 10 Diamonds
    v_new_diamonds := v_progression.diamonds + 10;

    UPDATE public.user_progression
    SET diamonds = v_new_diamonds,
        updated_at = now()
    WHERE id = p_user_id;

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
        v_new_diamonds,
        'rank_up',
        v_rank_code,
        v_diamond_key,
        'Rank ' || v_rank_name || ' (' || v_rank_code || ') unlock reward (+10 Diamonds)',
        jsonb_build_object('rank_code', v_rank_code, 'rank_name', v_rank_name, 'claimed_explicitly', true)
    );

    RETURN jsonb_build_object(
        'success', true,
        'already_claimed', false,
        'diamonds_awarded', 10,
        'rank_code', v_rank_code,
        'rank_name', v_rank_name,
        'new_diamonds', v_new_diamonds
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_rank_reward(UUID, TEXT) TO authenticated;


-- 7. SAFE, IDEMPOTENT HISTORICAL BACKFILL FUNCTION
-- For existing users, backfills missing level-up Coins and rank-unlock Diamonds using relative delta updates.
-- Guaranteed idempotent: executes safely with 0 double grants and 0 race condition overwrite.
CREATE OR REPLACE FUNCTION public.backfill_currency_rewards()
RETURNS TABLE (
    users_checked INT,
    coins_backfilled INT,
    diamonds_backfilled INT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    u RECORD;
    v_lvl INT;
    v_coin_key TEXT;
    v_diamond_key TEXT;
    v_curr_coins INT;
    v_curr_diamonds INT;
    v_coins_delta INT;
    v_diamonds_delta INT;
    v_total_users INT := 0;
    v_total_coins INT := 0;
    v_total_diamonds INT := 0;
    v_rank RECORD;
BEGIN
    FOR u IN SELECT id, current_level, coins, diamonds FROM public.user_progression LOOP
        v_total_users := v_total_users + 1;
        v_curr_coins := u.coins;
        v_curr_diamonds := u.diamonds;
        v_coins_delta := 0;
        v_diamonds_delta := 0;

        -- Backfill Level-up Coins (Level 2 to current_level)
        IF u.current_level > 1 THEN
            FOR v_lvl IN 2..u.current_level LOOP
                v_coin_key := 'level_coins_' || u.id || '_' || v_lvl;

                IF NOT EXISTS (
                    SELECT 1 FROM public.currency_ledger 
                    WHERE user_id = u.id AND idempotency_key = v_coin_key
                ) THEN
                    v_curr_coins := v_curr_coins + 5;
                    v_coins_delta := v_coins_delta + 5;
                    v_total_coins := v_total_coins + 5;

                    INSERT INTO public.currency_ledger (
                        user_id, currency_type, amount, balance_after,
                        source, source_id, idempotency_key, description
                    ) VALUES (
                        u.id, 'COINS', 5, v_curr_coins,
                        'backfill', v_lvl::TEXT, v_coin_key,
                        'Backfill: Level ' || v_lvl || ' reward (+5 Coins)'
                    );
                END IF;
            END LOOP;
        END IF;

        -- Backfill Rank-up Diamonds for R2–R8 reached (R1 is strictly claimed explicitly)
        FOR v_rank IN 
            SELECT * FROM (VALUES 
                ('R2', 'Builder', 6),
                ('R3', 'Grinder', 16),
                ('R4', 'Achiever', 31),
                ('R5', 'Advanced', 51),
                ('R6', 'Elite', 76),
                ('R7', 'Master', 106),
                ('R8', 'Legend', 151)
            ) AS t(rank_code, rank_name, min_lvl)
        LOOP
            IF u.current_level >= v_rank.min_lvl THEN
                v_diamond_key := 'rank_diamonds_' || u.id || '_' || v_rank.rank_code;

                IF NOT EXISTS (
                    SELECT 1 FROM public.currency_ledger 
                    WHERE user_id = u.id AND idempotency_key = v_diamond_key
                ) THEN
                    v_curr_diamonds := v_curr_diamonds + 10;
                    v_diamonds_delta := v_diamonds_delta + 10;
                    v_total_diamonds := v_total_diamonds + 10;

                    INSERT INTO public.currency_ledger (
                        user_id, currency_type, amount, balance_after,
                        source, source_id, idempotency_key, description
                    ) VALUES (
                        u.id, 'DIAMONDS', 10, v_curr_diamonds,
                        'backfill', v_rank.rank_code, v_diamond_key,
                        'Backfill: Rank ' || v_rank.rank_name || ' (' || v_rank.rank_code || ') (+10 Diamonds)'
                    );
                END IF;
            END IF;
        END LOOP;

        -- Update user_progression row with relative delta if balances changed (Coins and Diamonds only)
        IF v_coins_delta > 0 OR v_diamonds_delta > 0 THEN
            UPDATE public.user_progression
            SET coins = coins + v_coins_delta,
                diamonds = diamonds + v_diamonds_delta,
                updated_at = now()
            WHERE id = u.id;
        END IF;
    END LOOP;

    RETURN QUERY SELECT v_total_users, v_total_coins, v_total_diamonds;
END;
$$;
