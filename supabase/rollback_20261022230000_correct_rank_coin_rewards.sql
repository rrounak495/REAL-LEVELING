-- ==============================================================================
-- ROLLBACK SCRIPT: rollback_20261022230000_correct_rank_coin_rewards.sql
-- PURPOSE: Safely and reversibly undo migration 20261022230000_correct_rank_coin_rewards
--
-- TARGETED RECOVERY GUARANTEES:
-- 1. NO BROAD DELETIONS: Strictly targets ledger rows tagged with:
--      metadata->>'batch_id' = 'formula_coins_20261022'
--      AND metadata->>'migration' = '20261022230000_correct_rank_coin_rewards'
-- 2. RELATIVE BALANCE RESTORATION: Reverts the exact adjustment amount:
--      coins = GREATEST(0, coins - r.amount)
--    Preserving any intervening earnings from gameplay between migration and rollback.
-- 3. TRANSACTION SAFE: Row locks (FOR UPDATE) prevent concurrent race conditions.
-- ==============================================================================

DO $$
DECLARE
    r RECORD;
    v_total_reverted INT := 0;
    v_adjustments_reverted INT := 0;
BEGIN
    RAISE NOTICE 'Starting targeted transaction-safe rollback of formula reconciliation...';

    -- -------------------------------------------------------------------------
    -- STEP 1: REVERT ADJUSTMENTS (RELATIVE ARITHMETIC)
    -- -------------------------------------------------------------------------
    FOR r IN
        SELECT id, user_id, amount, idempotency_key, metadata
        FROM public.currency_ledger
        WHERE metadata->>'batch_id' = 'formula_coins_20261022'
          AND metadata->>'migration' = '20261022230000_correct_rank_coin_rewards'
          AND source = 'admin_adjustment'
        FOR UPDATE
    LOOP
        -- Relative deduction restores pre-migration balance while preserving interim earnings
        UPDATE public.user_progression
        SET coins = GREATEST(0, coins - r.amount),
            updated_at = now()
        WHERE id = r.user_id;

        DELETE FROM public.currency_ledger
        WHERE id = r.id;

        v_total_reverted := v_total_reverted + r.amount;
        v_adjustments_reverted := v_adjustments_reverted + 1;

        RAISE NOTICE 'Reverted adjustment of % coins for user % (ledger id: %)', 
            r.amount, r.user_id, r.id;
    END LOOP;

    -- Clean up individual backfilled level and rank ledger rows from this batch
    DELETE FROM public.currency_ledger
    WHERE metadata->>'batch_id' = 'formula_coins_20261022'
      AND metadata->>'migration' = '20261022230000_correct_rank_coin_rewards';

    RAISE NOTICE 'Rollback completed: % adjustment entries reversed, total net diff = % coins.',
        v_adjustments_reverted, v_total_reverted;

    -- -------------------------------------------------------------------------
    -- STEP 2: RESTORE PREVIOUS FUNCTION DEFINITIONS
    -- -------------------------------------------------------------------------

    -- 2A. Restore previous award_level_and_rank_currencies
    CREATE OR REPLACE FUNCTION public.award_level_and_rank_currencies(
        p_user_id UUID,
        p_old_level INT,
        p_new_level INT
    )
    RETURNS JSONB
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $fn_award$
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
        IF auth.role() = 'anon' OR (auth.uid() IS NOT NULL AND auth.uid() != p_user_id) THEN
            RAISE EXCEPTION 'Unauthorized: Caller cannot award currencies to another user';
        END IF;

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

        SELECT coins, diamonds INTO v_curr_coins, v_curr_diamonds
        FROM public.user_progression 
        WHERE id = p_user_id 
        FOR UPDATE;

        v_curr_coins := COALESCE(v_curr_coins, 0);
        v_curr_diamonds := COALESCE(v_curr_diamonds, 0);

        FOR v_lvl IN (p_old_level + 1)..p_new_level LOOP
            IF v_lvl > 1 THEN
                v_coin_key := 'level_coins_' || p_user_id || '_' || v_lvl;

                IF NOT EXISTS (
                    SELECT 1 FROM public.currency_ledger 
                    WHERE user_id = p_user_id AND idempotency_key = v_coin_key
                ) THEN
                    v_curr_coins := v_curr_coins + 5;
                    v_coins_awarded := v_coins_awarded + 5;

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
            END IF;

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
                ELSE v_rank_code := NULL;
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
                        user_id, currency_type, amount, balance_after,
                        source, source_id, idempotency_key, description, metadata
                    ) VALUES (
                        p_user_id, 'DIAMONDS', 10, v_curr_diamonds,
                        'rank_up', v_rank_code, v_diamond_key,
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
    $fn_award$;

    REVOKE EXECUTE ON FUNCTION public.award_level_and_rank_currencies(UUID, INT, INT) FROM public, authenticated, anon;

    -- 2B. Clean up temporary reconciliation function
    DROP FUNCTION IF EXISTS public.reconcile_formula_coin_balances();

    RAISE NOTICE 'Rollback completed successfully.';
END $$;
