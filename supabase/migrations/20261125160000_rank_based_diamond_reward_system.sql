-- ==============================================================================
-- MIGRATION: 20261125160000_rank_based_diamond_reward_system.sql
-- PURPOSE: Production-Grade Rank-Based Diamond Reward System (R1-R8 -> 5 Diamonds each)
--
-- BUSINESS RULES:
-- 1. Rank Milestones (5 Diamonds each, Max 40 Diamonds total):
--    - R1 Starter  (Level 1-5)   : 5 Diamonds
--    - R2 Builder  (Level 6-15)  : 5 Diamonds
--    - R3 Grinder  (Level 16-30) : 5 Diamonds
--    - R4 Achiever (Level 31-50) : 5 Diamonds
--    - R5 Advanced (Level 51-75) : 5 Diamonds
--    - R6 Elite    (Level 76-105): 5 Diamonds
--    - R7 Master   (Level 106-150): 5 Diamonds
--    - R8 Legend   (Level 151+)  : 5 Diamonds
-- 2. Existing Coins logic (+5 Coins/level, +10 Coins/rank) is preserved without regression.
-- 3. Double DB-level uniqueness guarantees zero duplicate Rank Diamond payouts.
-- 4. Existing user Diamond balances, Coins, XP, levels, streaks, and inventory are preserved.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. CANONICAL RANK MILESTONE DEFINITIONS HELPER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_rank_milestone_definitions()
RETURNS TABLE (
    rank_code TEXT,
    rank_name TEXT,
    min_level INT,
    max_level INT,
    diamond_reward INT
)
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
    SELECT * FROM (
        VALUES
            ('R1'::TEXT, 'Starter'::TEXT,  1,   5,         5),
            ('R2'::TEXT, 'Builder'::TEXT,  6,   15,        5),
            ('R3'::TEXT, 'Grinder'::TEXT,  16,  30,        5),
            ('R4'::TEXT, 'Achiever'::TEXT, 31,  50,        5),
            ('R5'::TEXT, 'Advanced'::TEXT, 51,  75,        5),
            ('R6'::TEXT, 'Elite'::TEXT,    76,  105,       5),
            ('R7'::TEXT, 'Master'::TEXT,   106, 150,       5),
            ('R8'::TEXT, 'Legend'::TEXT,   151, NULL::INT, 5)
    ) AS defs(rank_code, rank_name, min_level, max_level, diamond_reward);
$$;

REVOKE ALL ON FUNCTION public.get_rank_milestone_definitions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_rank_milestone_definitions() TO authenticated, service_role;


-- ------------------------------------------------------------------------------
-- 2. DATABASE-LEVEL UNIQUENESS & INTEGRITY CONSTRAINTS ON currency_ledger
-- ------------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_currency_ledger_user_rank_milestone_diamond
ON public.currency_ledger (user_id, source_id)
WHERE currency_type = 'DIAMONDS' AND source = 'rank_milestone';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_currency_ledger_rank_milestone_diamond'
    ) THEN
        ALTER TABLE public.currency_ledger
        ADD CONSTRAINT chk_currency_ledger_rank_milestone_diamond
        CHECK (
            NOT (currency_type = 'DIAMONDS' AND source = 'rank_milestone')
            OR (
                amount = 5
                AND source_id IN ('R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8')
            )
        );
    END IF;
END $$;


-- ------------------------------------------------------------------------------
-- 3. LEAST-PRIVILEGE RLS & COLUMN PROTECTION HARDENING
-- ------------------------------------------------------------------------------

-- 3A. user_progression: clients may ONLY read their own row; mutations via SECURITY DEFINER RPCs only
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_progression FROM PUBLIC, authenticated, anon;
GRANT SELECT ON TABLE public.user_progression TO authenticated;

CREATE OR REPLACE FUNCTION public.protect_user_progression_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        RAISE EXCEPTION 'Direct modification of user_progression is prohibited. Use authoritative server RPCs.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_protect_user_progression_columns
    BEFORE INSERT OR UPDATE ON public.user_progression
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_user_progression_columns();

ALTER POLICY "Users can insert own progression." ON public.user_progression WITH CHECK (false);
ALTER POLICY "Users can update non-XP progression fields." ON public.user_progression USING (false) WITH CHECK (false);

-- 3B. currency_ledger: read-only for authenticated owner
REVOKE INSERT, UPDATE, DELETE ON TABLE public.currency_ledger FROM PUBLIC, authenticated, anon;
GRANT SELECT ON TABLE public.currency_ledger TO authenticated;

-- 3C. rewards_history: read-only for authenticated owner; prevent forged client inserts
REVOKE INSERT, UPDATE, DELETE ON TABLE public.rewards_history FROM PUBLIC, authenticated, anon;
GRANT SELECT ON TABLE public.rewards_history TO authenticated;
ALTER POLICY "Users can insert their own rewards history" ON public.rewards_history WITH CHECK (false);


-- ------------------------------------------------------------------------------
-- 4. INTERNAL ATOMIC HELPER: sync_user_rank_diamond_rewards
--    Credits exactly +5 Diamonds for every unlocked & uncredited Rank (R1-R8).
--    Strictly idempotent via row locking + WHERE NOT EXISTS + ON CONFLICT DO NOTHING.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_user_rank_diamond_rewards(
    p_user_id UUID,
    p_is_backfill BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_progression RECORD;
    v_curr_diamonds INT := 0;
    v_diamonds_awarded INT := 0;
    v_unlocked_ranks JSONB := '[]'::jsonb;
    v_rank RECORD;
    v_idempotency_key TEXT;
    v_rows_inserted INT;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'p_user_id cannot be null';
    END IF;

    -- Ensure progression row exists and lock it exclusively for atomic update
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems, diamonds)
    VALUES (p_user_id, 0, 1, 0, 0, 0)
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    v_curr_diamonds := COALESCE(v_progression.diamonds, 0);

    FOR v_rank IN
        SELECT * FROM public.get_rank_milestone_definitions() defs
        WHERE defs.min_level <= COALESCE(v_progression.current_level, 1)
        ORDER BY defs.min_level ASC
    LOOP
        v_idempotency_key := 'rank_diamond_' || p_user_id || '_' || v_rank.rank_code;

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
        )
        SELECT
            p_user_id,
            'DIAMONDS',
            5,
            v_curr_diamonds + 5,
            'rank_milestone',
            v_rank.rank_code,
            v_idempotency_key,
            'Rank ' || v_rank.rank_name || ' (' || v_rank.rank_code || ') milestone reward (+5 Diamonds)',
            jsonb_build_object(
                'rank_code', v_rank.rank_code,
                'rank_name', v_rank.rank_name,
                'min_level', v_rank.min_level,
                'reward_type', 'rank_milestone',
                'diamond_amount', 5,
                'backfill', p_is_backfill
            )
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.currency_ledger cl
            WHERE cl.user_id = p_user_id
              AND cl.currency_type = 'DIAMONDS'
              AND (
                  (cl.source IN ('rank_milestone', 'rank_up', 'backfill') AND cl.source_id = v_rank.rank_code)
                  OR cl.idempotency_key IN (v_idempotency_key, 'rank_diamonds_' || p_user_id || '_' || v_rank.rank_code)
              )
        )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;

        IF v_rows_inserted = 1 THEN
            v_curr_diamonds := v_curr_diamonds + 5;
            v_diamonds_awarded := v_diamonds_awarded + 5;

            v_unlocked_ranks := v_unlocked_ranks || jsonb_build_object(
                'rank_code', v_rank.rank_code,
                'rank_name', v_rank.rank_name,
                'level', v_rank.min_level,
                'diamonds_awarded', 5
            );
        END IF;
    END LOOP;

    IF v_diamonds_awarded > 0 THEN
        UPDATE public.user_progression
        SET diamonds = v_curr_diamonds,
            updated_at = now()
        WHERE id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'diamonds_awarded', v_diamonds_awarded,
        'new_diamonds', v_curr_diamonds,
        'unlocked_ranks', v_unlocked_ranks,
        'current_level', COALESCE(v_progression.current_level, 1)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_user_rank_diamond_rewards(UUID, BOOLEAN) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.sync_user_rank_diamond_rewards(UUID, BOOLEAN) TO service_role;


-- ------------------------------------------------------------------------------
-- 5. UPDATE award_level_and_rank_currencies
--    Preserves Level Coins (+5/level) and Rank Coins (+10/rank),
--    AND atomically credits missing Rank Milestone Diamonds (+5/rank R1-R8).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_level_and_rank_currencies(
    p_user_id UUID,
    p_old_level INT,
    p_new_level INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_lvl INT;
    v_level_coins INT := 0;
    v_rank_coins INT := 0;
    v_diamonds_awarded INT := 0;
    v_unlocked_ranks JSONB := '[]'::jsonb;
    v_curr_coins INT;
    v_curr_diamonds INT;
    v_authoritative_level INT;
    v_coin_key TEXT;
    v_rank_coin_key TEXT;
    v_rank_diamond_key TEXT;
    v_rank_code TEXT;
    v_rank_name TEXT;
    v_rank RECORD;
    v_rows_inserted INT;
BEGIN
    IF (auth.jwt()->>'role') = 'anon'
       OR (current_user IN ('authenticated', 'anon') AND auth.uid() IS DISTINCT FROM p_user_id)
       OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id)
    THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot award currencies to another user';
    END IF;

    -- Lock progression row exclusively
    SELECT coins, diamonds, current_level
    INTO v_curr_coins, v_curr_diamonds, v_authoritative_level
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    v_curr_coins := COALESCE(v_curr_coins, 0);
    v_curr_diamonds := COALESCE(v_curr_diamonds, 0);
    v_authoritative_level := GREATEST(COALESCE(v_authoritative_level, 1), COALESCE(p_new_level, 1));

    -- A. Process Level-up & Rank-up Coins only when level increased
    IF p_new_level > p_old_level THEN
        FOR v_lvl IN (p_old_level + 1)..p_new_level LOOP
            -- Level Coins (+5 Coins per level)
            v_coin_key := 'level_coins_' || p_user_id || '_' || v_lvl;

            INSERT INTO public.currency_ledger (
                user_id, currency_type, amount, balance_after,
                source, source_id, idempotency_key, description, metadata
            )
            SELECT
                p_user_id, 'COINS', 5, v_curr_coins + 5,
                'level_up', v_lvl::TEXT, v_coin_key,
                'Level ' || v_lvl || ' reached reward (+5 Coins)',
                jsonb_build_object('level', v_lvl)
            WHERE NOT EXISTS (
                SELECT 1 FROM public.currency_ledger
                WHERE user_id = p_user_id AND idempotency_key = v_coin_key
            )
            ON CONFLICT DO NOTHING;

            GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;
            IF v_rows_inserted = 1 THEN
                v_curr_coins := v_curr_coins + 5;
                v_level_coins := v_level_coins + 5;
            END IF;

            -- Rank Coins (+10 Coins on rank threshold) - isolated from Diamond idempotency keys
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
                v_rank_coin_key := 'rank_coins_' || p_user_id || '_' || v_rank_code;

                INSERT INTO public.currency_ledger (
                    user_id, currency_type, amount, balance_after,
                    source, source_id, idempotency_key, description, metadata
                )
                SELECT
                    p_user_id, 'COINS', 10, v_curr_coins + 10,
                    'rank_up', v_rank_code, v_rank_coin_key,
                    'Rank ' || v_rank_name || ' (' || v_rank_code || ') unlock bonus (+10 Coins)',
                    jsonb_build_object('rank_code', v_rank_code, 'rank_name', v_rank_name, 'level', v_lvl, 'bonus_coins', 10)
                WHERE NOT EXISTS (
                    SELECT 1 FROM public.currency_ledger
                    WHERE user_id = p_user_id AND idempotency_key = v_rank_coin_key
                )
                ON CONFLICT DO NOTHING;

                GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;
                IF v_rows_inserted = 1 THEN
                    v_curr_coins := v_curr_coins + 10;
                    v_rank_coins := v_rank_coins + 10;
                END IF;
            END IF;
        END LOOP;
    END IF;

    -- B. Process ALL eligible Rank Milestone Diamonds (R1-R8 -> +5 Diamonds each)
    FOR v_rank IN
        SELECT * FROM public.get_rank_milestone_definitions() defs
        WHERE defs.min_level <= v_authoritative_level
        ORDER BY defs.min_level ASC
    LOOP
        v_rank_diamond_key := 'rank_diamond_' || p_user_id || '_' || v_rank.rank_code;

        INSERT INTO public.currency_ledger (
            user_id, currency_type, amount, balance_after,
            source, source_id, idempotency_key, description, metadata
        )
        SELECT
            p_user_id,
            'DIAMONDS',
            5,
            v_curr_diamonds + 5,
            'rank_milestone',
            v_rank.rank_code,
            v_rank_diamond_key,
            'Rank ' || v_rank.rank_name || ' (' || v_rank.rank_code || ') milestone reward (+5 Diamonds)',
            jsonb_build_object(
                'rank_code', v_rank.rank_code,
                'rank_name', v_rank.rank_name,
                'min_level', v_rank.min_level,
                'reward_type', 'rank_milestone',
                'diamond_amount', 5
            )
        WHERE NOT EXISTS (
            SELECT 1 FROM public.currency_ledger cl
            WHERE cl.user_id = p_user_id
              AND cl.currency_type = 'DIAMONDS'
              AND (
                  (cl.source IN ('rank_milestone', 'rank_up', 'backfill') AND cl.source_id = v_rank.rank_code)
                  OR cl.idempotency_key IN (v_rank_diamond_key, 'rank_diamonds_' || p_user_id || '_' || v_rank.rank_code)
              )
        )
        ON CONFLICT DO NOTHING;

        GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;
        IF v_rows_inserted = 1 THEN
            v_curr_diamonds := v_curr_diamonds + 5;
            v_diamonds_awarded := v_diamonds_awarded + 5;

            v_unlocked_ranks := v_unlocked_ranks || jsonb_build_object(
                'rank_code', v_rank.rank_code,
                'rank_name', v_rank.rank_name,
                'level', v_rank.min_level,
                'coins_awarded', 10,
                'diamonds_awarded', 5
            );
        END IF;
    END LOOP;

    -- C. Atomically persist Coin and Diamond balances
    UPDATE public.user_progression
    SET coins = v_curr_coins,
        diamonds = v_curr_diamonds,
        updated_at = now()
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'coins_awarded', v_level_coins + v_rank_coins,
        'level_coins_awarded', v_level_coins,
        'rank_coins_awarded', v_rank_coins,
        'diamonds_awarded', v_diamonds_awarded,
        'unlocked_ranks', v_unlocked_ranks,
        'new_coins', v_curr_coins,
        'new_diamonds', v_curr_diamonds
    );
END;
$$;

REVOKE ALL ON FUNCTION public.award_level_and_rank_currencies(UUID, INT, INT) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.award_level_and_rank_currencies(UUID, INT, INT) TO service_role;


-- ------------------------------------------------------------------------------
-- 6. UPDATE claim_rank_reward RPC
--    Allows idempotent claiming of any unlocked Rank Milestone (R1-R8 -> +5 Diamonds).
--    If already credited (via auto-unlock or backfill), returns already_claimed=true, 0 extra.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_rank_reward(
    p_user_id UUID,
    p_rank_code TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_progression RECORD;
    v_rank_code TEXT := UPPER(TRIM(COALESCE(p_rank_code, '')));
    v_rank RECORD;
    v_idempotency_key TEXT;
    v_rows_inserted INT;
    v_new_diamonds INT;
BEGIN
    IF (auth.jwt()->>'role') = 'anon'
       OR (current_user IN ('authenticated', 'anon') AND auth.uid() IS DISTINCT FROM p_user_id)
       OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id)
    THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot claim rank reward for another user';
    END IF;

    SELECT * INTO v_rank
    FROM public.get_rank_milestone_definitions() defs
    WHERE defs.rank_code = v_rank_code;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid rank code: %', p_rank_code;
    END IF;

    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User progression record not found for user: %', p_user_id;
    END IF;

    IF COALESCE(v_progression.current_level, 1) < v_rank.min_level THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'Level requirement not met for rank ' || v_rank.rank_code || ' (requires Level ' || v_rank.min_level || ', current is ' || COALESCE(v_progression.current_level, 1) || ')',
            'diamonds_awarded', 0,
            'current_diamonds', COALESCE(v_progression.diamonds, 0),
            'new_diamonds', COALESCE(v_progression.diamonds, 0)
        );
    END IF;

    v_idempotency_key := 'rank_diamond_' || p_user_id || '_' || v_rank.rank_code;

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
    )
    SELECT
        p_user_id,
        'DIAMONDS',
        5,
        COALESCE(v_progression.diamonds, 0) + 5,
        'rank_milestone',
        v_rank.rank_code,
        v_idempotency_key,
        'Rank ' || v_rank.rank_name || ' (' || v_rank.rank_code || ') milestone reward (+5 Diamonds)',
        jsonb_build_object(
            'rank_code', v_rank.rank_code,
            'rank_name', v_rank.rank_name,
            'min_level', v_rank.min_level,
            'reward_type', 'rank_milestone',
            'diamond_amount', 5,
            'claimed_explicitly', true
        )
    WHERE NOT EXISTS (
        SELECT 1 FROM public.currency_ledger cl
        WHERE cl.user_id = p_user_id
          AND cl.currency_type = 'DIAMONDS'
          AND (
              (cl.source IN ('rank_milestone', 'rank_up', 'backfill') AND cl.source_id = v_rank.rank_code)
              OR cl.idempotency_key IN (v_idempotency_key, 'rank_diamonds_' || p_user_id || '_' || v_rank.rank_code)
          )
    )
    ON CONFLICT DO NOTHING;

    GET DIAGNOSTICS v_rows_inserted = ROW_COUNT;

    IF v_rows_inserted = 0 THEN
        RETURN jsonb_build_object(
            'success', true,
            'already_claimed', true,
            'diamonds_awarded', 0,
            'coins_awarded', 0,
            'rank_code', v_rank.rank_code,
            'rank_name', v_rank.rank_name,
            'current_coins', COALESCE(v_progression.coins, 0),
            'current_diamonds', COALESCE(v_progression.diamonds, 0),
            'new_diamonds', COALESCE(v_progression.diamonds, 0)
        );
    END IF;

    v_new_diamonds := COALESCE(v_progression.diamonds, 0) + 5;

    UPDATE public.user_progression
    SET diamonds = v_new_diamonds,
        updated_at = now()
    WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'already_claimed', false,
        'diamonds_awarded', 5,
        'coins_awarded', 0,
        'rank_code', v_rank.rank_code,
        'rank_name', v_rank.rank_name,
        'new_coins', COALESCE(v_progression.coins, 0),
        'new_diamonds', v_new_diamonds
    );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_rank_reward(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_rank_reward(UUID, TEXT) TO authenticated, service_role;


-- ------------------------------------------------------------------------------
-- 7. READ-ONLY RPC: get_rank_milestone_rewards
--    Returns real-time status (locked | unlocked | claimed) for all 8 ranks.
--    NEVER mutates balances or awards Diamonds when opened!
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_rank_milestone_rewards(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_progression RECORD;
    v_ranks JSONB := '[]'::jsonb;
    v_earned_diamonds INT := 0;
BEGIN
    IF (auth.jwt()->>'role') = 'anon'
       OR (current_user IN ('authenticated', 'anon') AND auth.uid() IS DISTINCT FROM p_user_id)
       OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id)
    THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot read another user rank milestone status';
    END IF;

    SELECT id, current_level, diamonds, coins
    INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id;

    SELECT
        COALESCE(
            jsonb_agg(
                jsonb_build_object(
                    'rank_code', defs.rank_code,
                    'rank_name', defs.rank_name,
                    'min_level', defs.min_level,
                    'max_level', defs.max_level,
                    'diamond_reward', defs.diamond_reward,
                    'status', CASE
                        WHEN cl.id IS NOT NULL THEN 'claimed'
                        WHEN COALESCE(v_progression.current_level, 1) >= defs.min_level THEN 'unlocked'
                        ELSE 'locked'
                    END,
                    'claimed_at', cl.created_at,
                    'transaction_id', cl.id
                )
                ORDER BY defs.min_level ASC
            ),
            '[]'::jsonb
        ),
        COALESCE(SUM(CASE WHEN cl.id IS NOT NULL THEN 5 ELSE 0 END), 0)::INT
    INTO v_ranks, v_earned_diamonds
    FROM public.get_rank_milestone_definitions() defs
    LEFT JOIN LATERAL (
        SELECT l.id, l.created_at
        FROM public.currency_ledger l
        WHERE l.user_id = p_user_id
          AND l.currency_type = 'DIAMONDS'
          AND (
              (l.source IN ('rank_milestone', 'rank_up', 'backfill') AND l.source_id = defs.rank_code)
              OR l.idempotency_key IN ('rank_diamond_' || p_user_id || '_' || defs.rank_code, 'rank_diamonds_' || p_user_id || '_' || defs.rank_code)
          )
        ORDER BY l.created_at ASC
        LIMIT 1
    ) cl ON true;

    RETURN jsonb_build_object(
        'user_id', p_user_id,
        'current_level', COALESCE(v_progression.current_level, 1),
        'current_diamonds', COALESCE(v_progression.diamonds, 0),
        'current_coins', COALESCE(v_progression.coins, 0),
        'total_rank_diamonds_earned', v_earned_diamonds,
        'max_rank_diamonds', 40,
        'ranks', v_ranks
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_rank_milestone_rewards(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_rank_milestone_rewards(UUID) TO authenticated, service_role;


-- ------------------------------------------------------------------------------
-- 8. UPDATE handle_new_user & complete_onboarding FOR NEW LEVEL 1 USERS (+5 DIAMONDS R1)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, username, display_name, avatar_url)
    VALUES (
        new.id,
        'Hunter' || substr(new.id::text, 1, 6),
        COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name', ''),
        COALESCE(new.raw_user_meta_data->>'avatar_url', '')
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems, diamonds)
    VALUES (new.id, 0, 1, 0, 0, 0)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_settings (id) VALUES (new.id) ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.user_stats (user_id) VALUES (new.id) ON CONFLICT (user_id) DO NOTHING;
    INSERT INTO public.avatar_configs (id, base_model) VALUES (new.id, 'default_male') ON CONFLICT (id) DO NOTHING;
    INSERT INTO public.system_user_state (user_id) VALUES (new.id) ON CONFLICT (user_id) DO NOTHING;

    -- Credit R1 Starter milestone (+5 Diamonds) atomically for new Level 1 user
    PERFORM public.sync_user_rank_diamond_rewards(new.id, false);

    RETURN new;
END;
$$;

-- Also update complete_onboarding (9-arg signature) to ensure R1 milestone is synced
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text,
    p_display_name text,
    p_fitness_goal text,
    p_fitness_experience text,
    p_training_location text,
    p_available_daily_time integer,
    p_gender text,
    p_skill_ids uuid[],
    p_selected_goals text[] DEFAULT NULL::text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id uuid;
    v_clean_username text;
    v_clean_display_name text;
    v_final_selected_goals text[];
    v_primary_fitness_goal text;
    v_goal text;
    v_skill_id uuid;
    v_existing_skill_count integer;
    v_mapped_tier text;
    v_rank_sync jsonb;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_clean_username := lower(trim(p_username));
    IF length(v_clean_username) < 3 OR length(v_clean_username) > 30 THEN
        RAISE EXCEPTION 'Username must be between 3 and 30 characters';
    END IF;

    IF v_clean_username !~ '^[a-z0-9_]+$' THEN
        RAISE EXCEPTION 'Username can only contain alphanumeric characters and underscores';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.profiles
        WHERE lower(username) = v_clean_username AND id != v_user_id
    ) THEN
        RAISE EXCEPTION 'Username is already taken';
    END IF;

    IF p_selected_goals IS NOT NULL AND array_length(p_selected_goals, 1) > 0 THEN
        IF array_length(p_selected_goals, 1) < 2 OR array_length(p_selected_goals, 1) > 3 THEN
            RAISE EXCEPTION 'Must select between 2 and 3 goals';
        END IF;

        FOREACH v_goal IN ARRAY p_selected_goals
        LOOP
            IF v_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
                RAISE EXCEPTION 'Invalid goal selection: %', v_goal;
            END IF;
        END LOOP;

        v_final_selected_goals := p_selected_goals;

        SELECT g INTO v_primary_fitness_goal
        FROM unnest(p_selected_goals) AS g
        WHERE g IN ('weight_loss', 'muscle_gain', 'general_fitness')
        LIMIT 1;

        IF v_primary_fitness_goal IS NULL THEN
            v_primary_fitness_goal := 'general_fitness';
        END IF;
    ELSE
        IF p_fitness_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
            RAISE EXCEPTION 'Invalid fitness goal: %', p_fitness_goal;
        END IF;
        v_final_selected_goals := ARRAY[p_fitness_goal];
        v_primary_fitness_goal := CASE WHEN p_fitness_goal = 'deep_work' THEN 'general_fitness' ELSE p_fitness_goal END;
    END IF;

    v_mapped_tier := lower(p_fitness_experience);
    IF v_mapped_tier = 'advanced' THEN v_mapped_tier := 'experienced'; END IF;

    IF v_mapped_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
        RAISE EXCEPTION 'Invalid fitness experience: %', p_fitness_experience;
    END IF;

    IF p_training_location NOT IN ('home', 'gym', 'both') THEN
        RAISE EXCEPTION 'Invalid training location: %', p_training_location;
    END IF;

    IF p_available_daily_time NOT IN (15, 30, 45, 60) THEN
        RAISE EXCEPTION 'Invalid available daily time: %', p_available_daily_time;
    END IF;

    IF p_gender NOT IN ('male', 'female') THEN
        RAISE EXCEPTION 'Invalid gender selection: %', p_gender;
    END IF;

    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 5 THEN
        RAISE EXCEPTION 'Cannot select more than 5 initial skills';
    END IF;

    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 0 THEN
        SELECT COUNT(*) INTO v_existing_skill_count
        FROM public.skills
        WHERE id = ANY(p_skill_ids);

        IF v_existing_skill_count != array_length(p_skill_ids, 1) THEN
            RAISE EXCEPTION 'One or more selected skills do not exist';
        END IF;
    END IF;

    v_clean_display_name := COALESCE(NULLIF(trim(p_display_name), ''), v_clean_username);

    INSERT INTO public.profiles (
        id, username, display_name, fitness_goal, selected_goals,
        fitness_experience, training_location, available_daily_time,
        onboarding_status, onboarding_completed_at, updated_at
    )
    VALUES (
        v_user_id, v_clean_username, v_clean_display_name, v_primary_fitness_goal, v_final_selected_goals,
        v_mapped_tier, p_training_location, p_available_daily_time,
        'COMPLETED', now(), now()
    )
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        fitness_goal = EXCLUDED.fitness_goal,
        selected_goals = EXCLUDED.selected_goals,
        fitness_experience = EXCLUDED.fitness_experience,
        training_location = EXCLUDED.training_location,
        available_daily_time = EXCLUDED.available_daily_time,
        onboarding_status = 'COMPLETED',
        onboarding_completed_at = COALESCE(public.profiles.onboarding_completed_at, now()),
        updated_at = now();

    INSERT INTO public.avatar_configs (id, base_model, updated_at)
    VALUES (v_user_id, p_gender, now())
    ON CONFLICT (id) DO UPDATE
    SET base_model = EXCLUDED.base_model,
        updated_at = now();

    IF p_skill_ids IS NOT NULL THEN
        FOREACH v_skill_id IN ARRAY p_skill_ids
        LOOP
            INSERT INTO public.user_skills (user_id, skill_id, current_xp, current_level, started_at, last_activity_at)
            VALUES (v_user_id, v_skill_id, 0, 1, now(), now())
            ON CONFLICT DO NOTHING;
        END LOOP;
    END IF;

    -- Ensure R1 milestone Diamonds (+5) are credited on onboarding completion if not already credited
    v_rank_sync := public.sync_user_rank_diamond_rewards(v_user_id, false);

    PERFORM public.get_or_create_user_challenge_state(v_user_id, v_mapped_tier);
    PERFORM public.generate_daily_missions(v_user_id, v_mapped_tier);

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Onboarding completed successfully and Day 1 challenge initialized',
        'username', v_clean_username,
        'onboarding_status', 'COMPLETED',
        'tier', v_mapped_tier,
        'diamonds_awarded', COALESCE((v_rank_sync->>'diamonds_awarded')::INT, 0),
        'new_diamonds', COALESCE((v_rank_sync->>'new_diamonds')::INT, 0)
    );
END;
$$;


-- ------------------------------------------------------------------------------
-- 9. ADMIN-ONLY RECONCILIATION & BACKFILL PROCEDURE WITH DRY-RUN SUPPORT
--    Strict authorization: service_role / superuser only.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reconcile_rank_diamond_rewards(
    p_dry_run BOOLEAN DEFAULT true
)
RETURNS TABLE (
    user_id UUID,
    username TEXT,
    current_level INT,
    eligible_ranks TEXT[],
    already_present_count INT,
    credited_count INT,
    diamonds_before INT,
    diamonds_added INT,
    diamonds_after INT,
    status TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
#variable_conflict use_column
DECLARE
    u RECORD;
    v_username TEXT;
    v_eligible_ranks TEXT[];
    v_already_count INT;
    v_missing_count INT;
    v_sync_res JSONB;
    v_added INT;
BEGIN
    IF current_user IN ('authenticated', 'anon') AND (auth.jwt()->>'role') IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized: Only service_role or database administrator may run rank diamond backfill';
    END IF;

    FOR u IN
        SELECT up.id, COALESCE(up.current_level, 1) AS current_level, COALESCE(up.diamonds, 0) AS diamonds
        FROM public.user_progression up
        ORDER BY COALESCE(up.current_level, 1) DESC, up.created_at ASC
    LOOP
        SELECT COALESCE(p.username, 'unnamed') INTO v_username
        FROM public.profiles p WHERE p.id = u.id;

        SELECT
            COALESCE(array_agg(defs.rank_code ORDER BY defs.min_level), ARRAY[]::TEXT[]),
            COALESCE(count(*) FILTER (WHERE cl.id IS NOT NULL), 0)::INT,
            COALESCE(count(*) FILTER (WHERE cl.id IS NULL), 0)::INT
        INTO v_eligible_ranks, v_already_count, v_missing_count
        FROM public.get_rank_milestone_definitions() defs
        LEFT JOIN LATERAL (
            SELECT l.id
            FROM public.currency_ledger l
            WHERE l.user_id = u.id
              AND l.currency_type = 'DIAMONDS'
              AND (
                  (l.source IN ('rank_milestone', 'rank_up', 'backfill') AND l.source_id = defs.rank_code)
                  OR l.idempotency_key IN ('rank_diamond_' || u.id || '_' || defs.rank_code, 'rank_diamonds_' || u.id || '_' || defs.rank_code)
              )
            LIMIT 1
        ) cl ON true
        WHERE defs.min_level <= u.current_level;

        IF p_dry_run THEN
            user_id := u.id;
            username := v_username;
            current_level := u.current_level;
            eligible_ranks := v_eligible_ranks;
            already_present_count := v_already_count;
            credited_count := v_missing_count;
            diamonds_before := u.diamonds;
            diamonds_added := v_missing_count * 5;
            diamonds_after := u.diamonds + (v_missing_count * 5);
            status := CASE WHEN v_missing_count > 0 THEN 'dry_run_would_credit' ELSE 'dry_run_up_to_date' END;
            RETURN NEXT;
        ELSE
            IF v_missing_count > 0 THEN
                v_sync_res := public.sync_user_rank_diamond_rewards(u.id, true);
                v_added := COALESCE((v_sync_res->>'diamonds_awarded')::INT, 0);

                user_id := u.id;
                username := v_username;
                current_level := u.current_level;
                eligible_ranks := v_eligible_ranks;
                already_present_count := v_already_count;
                credited_count := v_added / 5;
                diamonds_before := u.diamonds;
                diamonds_added := v_added;
                diamonds_after := COALESCE((v_sync_res->>'new_diamonds')::INT, u.diamonds + v_added);
                status := CASE WHEN v_added > 0 THEN 'credited' ELSE 'up_to_date' END;
                RETURN NEXT;
            ELSE
                user_id := u.id;
                username := v_username;
                current_level := u.current_level;
                eligible_ranks := v_eligible_ranks;
                already_present_count := v_already_count;
                credited_count := 0;
                diamonds_before := u.diamonds;
                diamonds_added := 0;
                diamonds_after := u.diamonds;
                status := 'up_to_date';
                RETURN NEXT;
            END IF;
        END IF;
    END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_rank_diamond_rewards(BOOLEAN) FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.reconcile_rank_diamond_rewards(BOOLEAN) TO service_role;

-- Update legacy backfill_currency_rewards to ensure its diamond check aligns with 5 Diamonds/rank (R1-R8)
CREATE OR REPLACE FUNCTION public.backfill_currency_rewards()
RETURNS TABLE(users_checked integer, coins_backfilled integer, diamonds_backfilled integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_users INT := 0;
    v_diamonds INT := 0;
    r RECORD;
BEGIN
    IF current_user IN ('authenticated', 'anon') AND (auth.jwt()->>'role') IS DISTINCT FROM 'service_role' THEN
        RAISE EXCEPTION 'Unauthorized: service_role only';
    END IF;

    FOR r IN SELECT * FROM public.reconcile_rank_diamond_rewards(false) LOOP
        v_users := v_users + 1;
        v_diamonds := v_diamonds + COALESCE(r.diamonds_added, 0);
    END LOOP;

    RETURN QUERY SELECT v_users, 0, v_diamonds;
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_currency_rewards() FROM PUBLIC, authenticated, anon;
GRANT EXECUTE ON FUNCTION public.backfill_currency_rewards() TO service_role;

-- Update grant_xp to enforce strict caller auth AND ensure unlocked rank diamond milestones
-- are synced even on non-level-up XP grants if any rank reward was missing.
CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id uuid,
    p_amount integer,
    p_reward_type text DEFAULT 'xp'::text,
    p_source text DEFAULT 'system'::text,
    p_source_id uuid DEFAULT NULL::uuid,
    p_occurrence_key text DEFAULT NULL::text,
    p_description text DEFAULT 'XP Granted'::text,
    p_coins integer DEFAULT 0,
    p_gems integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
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
    IF (auth.jwt()->>'role') = 'anon'
       OR (current_user IN ('authenticated', 'anon') AND auth.uid() IS DISTINCT FROM p_user_id)
       OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id)
    THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot grant XP to another user';
    END IF;

    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN
        v_profile_tz := 'UTC';
    END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems, diamonds)
    VALUES (p_user_id, 0, 1, 0, 0, 0)
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_progression
    FROM public.user_progression
    WHERE id = p_user_id
    FOR UPDATE;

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

    IF p_source = 'personal_task' AND p_source_id IS NOT NULL THEN
        IF EXISTS (
            SELECT 1 FROM public.rewards_history
            WHERE user_id = p_user_id
              AND source = 'personal_task'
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
                'requested_xp', 10,
                'reason', 'task_already_rewarded_today',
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

    v_global_remaining := GREATEST(0, 200 - v_today_total_xp);

    IF p_source = 'personal_task' THEN
        v_requested_xp := 10;
        v_coins := 0;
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
        v_coins := 0;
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
        v_coins := 0;
        v_gems := 0;
        v_actual_xp := v_requested_xp;

    ELSE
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

    INSERT INTO public.rewards_history (
        user_id, reward_type, source, source_id, occurrence_key, requested_xp, xp, coins, gems, description, daily_date, created_at
    ) VALUES (
        p_user_id, p_reward_type, p_source, p_source_id, v_occurrence_key, v_requested_xp, v_actual_xp, v_coins, v_gems, v_desc, v_daily_date, now()
    );

    UPDATE public.user_progression
    SET total_xp = total_xp + v_actual_xp,
        coins = coins + v_coins,
        gems = gems + v_gems,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    INSERT INTO public.user_stats (user_id, total_xp_earned, total_coins_earned, total_gems_earned)
    VALUES (p_user_id, v_actual_xp, v_coins, v_gems)
    ON CONFLICT (user_id) DO UPDATE
    SET total_xp_earned = COALESCE(public.user_stats.total_xp_earned, 0) + v_actual_xp,
        total_coins_earned = COALESCE(public.user_stats.total_coins_earned, 0) + v_coins,
        total_gems_earned = COALESCE(public.user_stats.total_gems_earned, 0) + v_gems,
        updated_at = now();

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

        IF v_new_level >= 6 THEN
            PERFORM public.evaluate_level_milestones(p_user_id);
        END IF;

        v_currency_rewards := public.award_level_and_rank_currencies(p_user_id, v_old_level, v_new_level);
        v_coins_from_levels := COALESCE((v_currency_rewards->>'coins_awarded')::INT, 0);
        v_diamonds_from_ranks := COALESCE((v_currency_rewards->>'diamonds_awarded')::INT, 0);
        v_unlocked_ranks := COALESCE(v_currency_rewards->'unlocked_ranks', '[]'::jsonb);

        SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
    ELSE
        -- Sync any missing rank milestone Diamonds (e.g. R1 at Level 1) without extra level coins
        v_currency_rewards := public.sync_user_rank_diamond_rewards(p_user_id, false);
        v_diamonds_from_ranks := COALESCE((v_currency_rewards->>'diamonds_awarded')::INT, 0);
        v_unlocked_ranks := COALESCE(v_currency_rewards->'unlocked_ranks', '[]'::jsonb);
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
$function$;
