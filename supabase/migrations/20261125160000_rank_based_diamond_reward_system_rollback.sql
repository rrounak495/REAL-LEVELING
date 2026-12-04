-- ==============================================================================
-- ROLLBACK MIGRATION: 20261125160000_rank_based_diamond_reward_system_rollback.sql
-- PURPOSE: Safe, relative rollback for Rank-Based Diamond Reward System.
-- NOTE: Reverses only the rank_milestone diamond grants by relative subtraction
--       so interim user earnings/spends are preserved, and removes new objects.
--       DO NOT EXECUTE IN PRODUCTION WITHOUT EXPLICIT APPROVAL.
-- ==============================================================================

BEGIN;

-- 1. Relative rollback of rank_milestone diamond ledger rows created by this system
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT user_id, COALESCE(SUM(amount), 0)::INT AS total_rank_diamonds
        FROM public.currency_ledger
        WHERE currency_type = 'DIAMONDS'
          AND source = 'rank_milestone'
        GROUP BY user_id
    LOOP
        UPDATE public.user_progression
        SET diamonds = GREATEST(0, diamonds - r.total_rank_diamonds),
            updated_at = now()
        WHERE id = r.user_id;
    END LOOP;

    DELETE FROM public.currency_ledger
    WHERE currency_type = 'DIAMONDS'
      AND source = 'rank_milestone';
END $$;

-- 2. Drop new constraints, triggers, and helper functions
DROP TRIGGER IF EXISTS trg_protect_user_progression_columns ON public.user_progression;
DROP FUNCTION IF EXISTS public.protect_user_progression_columns();
DROP INDEX IF EXISTS public.uq_currency_ledger_user_rank_milestone_diamond;
ALTER TABLE public.currency_ledger DROP CONSTRAINT IF EXISTS chk_currency_ledger_rank_milestone_diamond;

DROP FUNCTION IF EXISTS public.reconcile_rank_diamond_rewards(BOOLEAN);
DROP FUNCTION IF EXISTS public.get_rank_milestone_rewards(UUID);
DROP FUNCTION IF EXISTS public.sync_user_rank_diamond_rewards(UUID, BOOLEAN);
DROP FUNCTION IF EXISTS public.get_rank_milestone_definitions();

COMMIT;
