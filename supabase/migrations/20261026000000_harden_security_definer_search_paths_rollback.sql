-- Rollback Migration: 20261026000000_harden_security_definer_search_paths_rollback.sql
-- Purpose: Restore previous definition of mark_guide_completed and reset search_path

CREATE OR REPLACE FUNCTION public.mark_guide_completed(p_guide_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO public.first_use_guides (user_id, guide_id)
    VALUES (auth.uid(), p_guide_id)
    ON CONFLICT (user_id, guide_id) DO NOTHING;
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_guide_completed(TEXT) TO authenticated, service_role, anon;
