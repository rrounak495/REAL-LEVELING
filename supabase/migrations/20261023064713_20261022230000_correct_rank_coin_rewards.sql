-- ==============================================================================
-- MIGRATION: 20261022230000_correct_rank_coin_rewards.sql
-- PURPOSE: Strict Formula-Based Coin & Rank Reward System and Production Reconciliation
--
-- EXACT AUTHORITATIVE RULES:
-- 1. Every Level = 5 Coins:
--    - Reaching Level 1 awards 5 Coins.
--    - Every subsequent level awards 5 Coins.
--    - Level coins formula: current_level * 5.
-- 2. Every Unlocked Rank = 10 Coins:
--    - R1 Starter (Level 1): 10 Coins
--    - R2 Builder (Level 6): 10 Coins
--    - R3 Grinder (Level 16): 10 Coins
--    - R4 Achiever (Level 31): 10 Coins
--    - R5 Advanced (Level 51): 10 Coins
--    - R6 Elite (Level 76): 10 Coins
--    - R7 Master (Level 106): 10 Coins
--    - R8 Legend (Level 151): 10 Coins
-- 3. Completing tasks/missions alone awards 0 Coins. Coins come ONLY from level & rank rewards.
-- 4. Reference Verification (Level 17 at R3):
--    - Level Coins: 17 * 5 = 85 Coins
--    - Rank Coins: R1 (10) + R2 (10) + R3 (10) = 30 Coins
--    - TOTAL EXPECTED BALANCE = 115 COINS.
-- ==============================================================================

-- 1. UPDATE award_level_and_rank_currencies
-- Strictly enforces: Level = 5 Coins, Rank = 10 Coins, 0 Diamonds for rank progression.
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
    v_level_coins INT := 0;
    v_rank_coins INT := 0;
    v_unlocked_ranks JSONB := '[]'::jsonb;
    v_curr_coins INT;
    v_curr_diamonds INT;
    v_coin_key TEXT;
    v_rank_key TEXT;
    v_rank_code TEXT;
    v_rank_name TEXT;
BEGIN
    -- Strict authorization check
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot award currencies to another user';
    END IF;

    -- Guard: only process if level increased
    IF p_new_level <= p_old_level THEN
        SELECT coins, diamonds INTO v_curr_coins, v_curr_diamonds
        FROM public.user_progression WHERE id = p_user_id;

        RETURN jsonb_build_object(
            'coins_awarded', 0,
            'level_coins_awarded', 0,
            'rank_coins_awarded', 0,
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

    -- Loop through every crossed level
    FOR v_lvl IN (p_old_level + 1)..p_new_level LOOP
        -- -------------------------------------------------------------
        -- A. LEVEL COINS: Exactly 5 Coins for every level reached
        -- -------------------------------------------------------------
        v_coin_key := 'level_coins_' || p_user_id || '_' || v_lvl;

        IF NOT EXISTS (
            SELECT 1 FROM public.currency_ledger 
            WHERE user_id = p_user_id AND idempotency_key = v_coin_key
        ) THEN
            v_curr_coins := v_curr_coins + 5;
            v_level_coins := v_level_coins + 5;

            INSERT INTO public.currency_ledger (
                user_id, currency_type, amount, balance_after,
                source, source_id, idempotency_key, description, metadata
            ) VALUES (
                p_user_id, 'COINS', 5, v_curr_coins,
                'level_up', v_lvl::TEXT, v_coin_key,
                'Level ' || v_lvl || ' reached reward (+5 Coins)',
                jsonb_build_object('level', v_lvl)
            );
        END IF;

        -- -------------------------------------------------------------
        -- B. RANK COINS: Exactly +10 Coins on unlock of ranks R1–R8
        -- -------------------------------------------------------------
        v_rank_code := NULL;
        v_rank_name := NULL;

        CASE v_lvl
            WHEN 1   THEN v_rank_code := 'R1'; v_rank_name := 'Starter';
            WHEN 6   THEN v_rank_code := 'R2'; v_rank_name := 'Builder';
            WHEN 16  THEN v_rank_code := 'R3'; v_rank_name := 'Grinder';
            WHEN 31  THEN v_rank_code := 'R4'; v_rank_name := 'Achiever';
            WHEN 51  THEN v_rank_code := 'R5'; v_rank_name := 'Advanced';
            WHEN 76  THEN v_rank_code := 'R6'; v_rank_name := 'Elite';
            WHEN 106 THEN v_rank_code := 'R7'; v_rank_name := 'Master';
            WHEN 151 THEN v_rank_code := 'R8'; v_rank_name := 'Legend';
            ELSE v_rank_code := NULL;
        END CASE;

        IF v_rank_code IS NOT NULL THEN
            v_rank_key := 'rank_coins_' || p_user_id || '_' || v_rank_code;

            IF NOT EXISTS (
                SELECT 1 FROM public.currency_ledger 
                WHERE user_id = p_user_id 
                  AND (idempotency_key = v_rank_key OR idempotency_key = 'rank_diamonds_' || p_user_id || '_' || v_rank_code)
            ) THEN
                v_curr_coins := v_curr_coins + 10;
                v_rank_coins := v_rank_coins + 10;

                INSERT INTO public.currency_ledger (
                    user_id, currency_type, amount, balance_after,
                    source, source_id, idempotency_key, description, metadata
                ) VALUES (
                    p_user_id, 'COINS', 10, v_curr_coins,
                    'rank_up', v_rank_code, v_rank_key,
                    'Rank ' || v_rank_name || ' (' || v_rank_code || ') unlock bonus (+10 Coins)',
                    jsonb_build_object('rank_code', v_rank_code, 'rank_name', v_rank_name, 'level', v_lvl, 'bonus_coins', 10)
                );

                v_unlocked_ranks := v_unlocked_ranks || jsonb_build_object(
                    'rank_code', v_rank_code,
                    'rank_name', v_rank_name,
                    'level', v_lvl,
                    'coins_awarded', 10
                );
            END IF;
        END IF;
    END LOOP;

    -- Update progression balances atomically (Coins only; Diamonds untouched)
    UPDATE public.user_progression
    SET coins = v_curr_coins,
        updated_at = now()
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'coins_awarded', v_level_coins + v_rank_coins,
        'level_coins_awarded', v_level_coins,
        'rank_coins_awarded', v_rank_coins,
        'diamonds_awarded', 0,
        'unlocked_ranks', v_unlocked_ranks,
        'new_coins', v_curr_coins,
        'new_diamonds', v_curr_diamonds
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.award_level_and_rank_currencies(UUID, INT, INT) FROM public, authenticated, anon;


-- 2. UPDATE claim_rank_reward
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
    v_rank_key TEXT;
    v_new_coins INT;
BEGIN
    IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot claim rank reward for another user';
    END IF;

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

    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User progression record not found for user: %', p_user_id;
    END IF;

    IF v_progression.current_level < v_min_level THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'Level requirement not met for rank ' || v_rank_code || ' (requires Level ' || v_min_level || ', current is ' || v_progression.current_level || ')'
        );
    END IF;

    v_rank_key := 'rank_coins_' || p_user_id || '_' || v_rank_code;
    IF EXISTS (
        SELECT 1 FROM public.currency_ledger 
        WHERE user_id = p_user_id 
          AND idempotency_key IN (v_rank_key, 'rank_diamonds_' || p_user_id || '_' || v_rank_code)
    ) THEN
        RETURN jsonb_build_object(
            'success', true,
            'already_claimed', true,
            'coins_awarded', 0,
            'diamonds_awarded', 0,
            'current_coins', v_progression.coins,
            'current_diamonds', v_progression.diamonds
        );
    END IF;

    v_new_coins := v_progression.coins + 10;

    UPDATE public.user_progression
    SET coins = v_new_coins,
        updated_at = now()
    WHERE id = p_user_id;

    INSERT INTO public.currency_ledger (
        user_id, currency_type, amount, balance_after,
        source, source_id, idempotency_key, description, metadata
    ) VALUES (
        p_user_id, 'COINS', 10, v_new_coins,
        'rank_up', v_rank_code, v_rank_key,
        'Rank ' || v_rank_name || ' (' || v_rank_code || ') explicit claim bonus (+10 Coins)',
        jsonb_build_object('rank_code', v_rank_code, 'rank_name', v_rank_name, 'min_level', v_min_level, 'bonus_coins', 10)
    );

    RETURN jsonb_build_object(
        'success', true,
        'already_claimed', false,
        'coins_awarded', 10,
        'diamonds_awarded', 0,
        'rank_code', v_rank_code,
        'rank_name', v_rank_name,
        'new_coins', v_new_coins,
        'new_diamonds', v_progression.diamonds
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_rank_reward(UUID, TEXT) TO authenticated;


-- 3. RECONCILIATION FUNCTION: RECONCILE ALL USERS TO EXACT AUTHORITATIVE FORMULA
-- Formula: target_coins = (current_level * 5) + (unlocked_ranks * 10)
CREATE OR REPLACE FUNCTION public.reconcile_formula_coin_balances()
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    current_level INT,
    old_coins INT,
    target_coins INT,
    level_coins_total INT,
    rank_coins_total INT,
    adjustment_amount INT,
    final_coins INT,
    unlocked_ranks TEXT[],
    status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
    u RECORD;
    v_username TEXT;
    v_expected_level_coins INT;
    v_expected_rank_coins INT;
    v_target_coins INT;
    v_ranks_added TEXT[];
    v_rank_key TEXT;
    v_coin_key TEXT;
    v_lvl INT;
    v_diff INT;
    r RECORD;
BEGIN
    IF auth.role() = 'authenticated' AND auth.jwt()->>'role' != 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized: Only service_role can run currency reconciliation';
    END IF;

    FOR u IN 
        SELECT up.id, up.current_level, up.coins 
        FROM public.user_progression up
        FOR UPDATE
    LOOP
        SELECT COALESCE(p.username, 'unnamed') INTO v_username FROM public.profiles p WHERE p.id = u.id;

        -- 1. Calculate authoritative formula balance
        -- Every level = 5 Coins
        v_expected_level_coins := u.current_level * 5;

        -- Every unlocked rank = 10 Coins
        v_expected_rank_coins := 0;
        v_ranks_added := ARRAY[]::TEXT[];

        FOR r IN 
            SELECT * FROM (
                VALUES 
                    (1, 'R1', 'Starter'),
                    (6, 'R2', 'Builder'),
                    (16, 'R3', 'Grinder'),
                    (31, 'R4', 'Achiever'),
                    (51, 'R5', 'Advanced'),
                    (76, 'R6', 'Elite'),
                    (106, 'R7', 'Master'),
                    (151, 'R8', 'Legend')
            ) AS t(req_level, rank_code, rank_name)
            WHERE t.req_level <= u.current_level
            ORDER BY t.req_level ASC
        LOOP
            v_expected_rank_coins := v_expected_rank_coins + 10;
            v_ranks_added := array_append(v_ranks_added, r.rank_code);
        END LOOP;

        v_target_coins := v_expected_level_coins + v_expected_rank_coins;
        v_diff := v_target_coins - u.coins;

        -- 2. Backfill individual level ledger entries (Level 1..current_level)
        FOR v_lvl IN 1..u.current_level LOOP
            v_coin_key := 'level_coins_' || u.id || '_' || v_lvl;
            IF NOT EXISTS (
                SELECT 1 FROM public.currency_ledger 
                WHERE currency_ledger.user_id = u.id AND idempotency_key = v_coin_key
            ) THEN
                INSERT INTO public.currency_ledger (
                    user_id, currency_type, amount, balance_after,
                    source, source_id, idempotency_key, description, metadata
                ) VALUES (
                    u.id, 'COINS', 5, v_target_coins,
                    'level_up', v_lvl::TEXT, v_coin_key,
                    'Level ' || v_lvl || ' reward (+5 Coins)',
                    jsonb_build_object(
                        'migration', '20261022230000_correct_rank_coin_rewards',
                        'batch_id', 'formula_coins_20261022',
                        'reconciled', true,
                        'level', v_lvl
                    )
                );
            END IF;
        END LOOP;

        -- 3. Backfill individual rank ledger entries
        FOR r IN 
            SELECT * FROM (
                VALUES 
                    (1, 'R1', 'Starter'),
                    (6, 'R2', 'Builder'),
                    (16, 'R3', 'Grinder'),
                    (31, 'R4', 'Achiever'),
                    (51, 'R5', 'Advanced'),
                    (76, 'R6', 'Elite'),
                    (106, 'R7', 'Master'),
                    (151, 'R8', 'Legend')
            ) AS t(req_level, rank_code, rank_name)
            WHERE t.req_level <= u.current_level
            ORDER BY t.req_level ASC
        LOOP
            v_rank_key := 'rank_coins_' || u.id || '_' || r.rank_code;
            IF NOT EXISTS (
                SELECT 1 FROM public.currency_ledger 
                WHERE currency_ledger.user_id = u.id AND idempotency_key = v_rank_key
            ) THEN
                INSERT INTO public.currency_ledger (
                    user_id, currency_type, amount, balance_after,
                    source, source_id, idempotency_key, description, metadata
                ) VALUES (
                    u.id, 'COINS', 10, v_target_coins,
                    'rank_up', r.rank_code, v_rank_key,
                    'Rank ' || r.rank_name || ' (' || r.rank_code || ') unlock bonus (+10 Coins)',
                    jsonb_build_object(
                        'migration', '20261022230000_correct_rank_coin_rewards',
                        'batch_id', 'formula_coins_20261022',
                        'reconciled', true,
                        'rank_code', r.rank_code,
                        'level', r.req_level
                    )
                );
            END IF;
        END LOOP;

        -- 4. Record ledger adjustment entry for the net reconciliation diff if balance changed
        IF v_diff != 0 THEN
            INSERT INTO public.currency_ledger (
                user_id, currency_type, amount, balance_after,
                source, source_id, idempotency_key, description, metadata
            ) VALUES (
                u.id, 'COINS', v_diff, v_target_coins,
                'admin_adjustment', 'formula_reconciliation_20261022',
                'reconcile_formula_' || u.id || '_20261022',
                'Reconciled coin balance to strict formula: (level*5 + rank*10)',
                jsonb_build_object(
                    'migration', '20261022230000_correct_rank_coin_rewards',
                    'batch_id', 'formula_coins_20261022',
                    'reconciled', true,
                    'old_coins', u.coins,
                    'adjustment', v_diff,
                    'new_coins', v_target_coins
                )
            );

            UPDATE public.user_progression
            SET coins = v_target_coins,
                updated_at = now()
            WHERE public.user_progression.id = u.id;

            user_id := u.id;
            username := v_username;
            current_level := u.current_level;
            old_coins := u.coins;
            target_coins := v_target_coins;
            level_coins_total := v_expected_level_coins;
            rank_coins_total := v_expected_rank_coins;
            adjustment_amount := v_diff;
            final_coins := v_target_coins;
            unlocked_ranks := v_ranks_added;
            status := 'reconciled_to_formula';
            RETURN NEXT;
        ELSE
            user_id := u.id;
            username := v_username;
            current_level := u.current_level;
            old_coins := u.coins;
            target_coins := v_target_coins;
            level_coins_total := v_expected_level_coins;
            rank_coins_total := v_expected_rank_coins;
            adjustment_amount := 0;
            final_coins := u.coins;
            unlocked_ranks := v_ranks_added;
            status := 'unmodified';
            RETURN NEXT;
        END IF;
    END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reconcile_formula_coin_balances() FROM public, authenticated, anon;
