-- Rollback Migration: 20261026020000_authorize_get_blocked_users_rollback.sql
-- Purpose: Restore previous definition of get_blocked_users

CREATE OR REPLACE FUNCTION public.get_blocked_users(p_user_id UUID)
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT blocked_id FROM public.user_blocks WHERE blocker_id = p_user_id
    UNION
    SELECT blocker_id FROM public.user_blocks WHERE blocked_id = p_user_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_blocked_users(UUID) TO authenticated, service_role, anon;
