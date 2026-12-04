-- Migration: 20261026000000_harden_security_definer_search_paths.sql
-- Security Finding: SEC-02 (SECURITY DEFINER Search Path Hardening)
-- Purpose: Set explicit, locked search_path = public, pg_temp on mark_guide_completed and legacy definer functions
--          to prevent search path manipulation and temporary object hijacking in SECURITY DEFINER contexts.

-- 1. Harden public.mark_guide_completed
CREATE OR REPLACE FUNCTION public.mark_guide_completed(p_guide_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Authentication required to mark guides completed';
    END IF;

    INSERT INTO public.first_use_guides (user_id, guide_id)
    VALUES (auth.uid(), p_guide_id)
    ON CONFLICT (user_id, guide_id) DO NOTHING;
END;
$$;

-- Restrict execution to authenticated users and service role
REVOKE EXECUTE ON FUNCTION public.mark_guide_completed(TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_guide_completed(TEXT) TO authenticated, service_role;

-- 2. Standardize search_path = public, pg_temp on remaining definer functions
DO $$
BEGIN
    -- submit_boss_contribution
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'submit_boss_contribution'
    ) THEN
        EXECUTE 'ALTER FUNCTION public.submit_boss_contribution(UUID, UUID, UUID, DECIMAL, TEXT) SET search_path = public, pg_temp;';
    END IF;

    -- add_daily_progress
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'add_daily_progress'
    ) THEN
        EXECUTE 'ALTER FUNCTION public.add_daily_progress(UUID, INT) SET search_path = public, pg_temp;';
    END IF;

    -- claim_daily_chest
    IF EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public' AND p.proname = 'claim_daily_chest'
    ) THEN
        EXECUTE 'ALTER FUNCTION public.claim_daily_chest(UUID) SET search_path = public, pg_temp;';
    END IF;
END $$;
