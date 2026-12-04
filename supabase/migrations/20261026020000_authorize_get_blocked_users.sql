-- Migration: 20261026020000_authorize_get_blocked_users.sql
-- Security Finding: SEC-04 (get_blocked_users IDOR & Social Privacy Leakage)
-- Purpose: Enforce strict caller validation asserting auth.uid() = p_user_id in get_blocked_users,
--          preventing unauthorized accounts from harvesting social block lists of arbitrary users.

CREATE OR REPLACE FUNCTION public.get_blocked_users(p_user_id UUID)
RETURNS SETOF UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    -- Assert caller is authenticated
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Caller must be authenticated to retrieve blocked users';
    END IF;

    -- Assert caller cannot query another user's block list
    IF (auth.jwt()->>'role') = 'anon' OR (auth.role() = 'authenticated' AND auth.uid() != p_user_id) THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot retrieve blocked users for another account';
    END IF;

    RETURN QUERY
    SELECT blocked_id FROM public.user_blocks WHERE blocker_id = p_user_id
    UNION
    SELECT blocker_id FROM public.user_blocks WHERE blocked_id = p_user_id;
END;
$$;

-- Revoke execution from public and anon roles; grant exclusively to authenticated and service_role
REVOKE EXECUTE ON FUNCTION public.get_blocked_users(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_blocked_users(UUID) TO authenticated, service_role;
