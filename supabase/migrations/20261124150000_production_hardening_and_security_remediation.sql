-- Migration: 20261124150000_production_hardening_and_security_remediation.sql
-- Description: Comprehensive production security hardening:
-- 1. Hardens global_leaderboard view with security_barrier = true and explicit role grants
-- 2. Sets explicit immutable search_path on 7 legacy trigger/utility functions
-- 3. Revokes execute privileges from PUBLIC and anon roles on 8 sensitive RPC functions
-- 4. Optimizes 109 RLS policies with InitPlan (SELECT auth.uid()) / (SELECT auth.role()) to eliminate per-row re-evaluation

BEGIN;

-- ============================================================================
-- 1. global_leaderboard Security Hardening
-- ============================================================================
ALTER VIEW public.global_leaderboard SET (security_barrier = true);
GRANT SELECT ON public.global_leaderboard TO authenticated;
REVOKE ALL ON public.global_leaderboard FROM anon;

-- ============================================================================
-- 2. Explicit search_path for 7 Legacy Functions
-- ============================================================================
ALTER FUNCTION public.handle_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_user_missions_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_user_stats_updated_at() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_system_updated_at_column() SET search_path = public, pg_temp;
ALTER FUNCTION public.protect_profile_system_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.protect_user_skills_system_columns() SET search_path = public, pg_temp;
ALTER FUNCTION public.test_ping() SET search_path = public, pg_temp;

-- ============================================================================
-- 3. Revoke Unauthorized anon Role Execution on 8 Sensitive RPC Functions
-- ============================================================================
-- 1. backfill_currency_rewards (internal maintenance)
REVOKE EXECUTE ON FUNCTION public.backfill_currency_rewards() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.backfill_currency_rewards() TO service_role;

-- 2. change_challenge_tier
REVOKE EXECUTE ON FUNCTION public.change_challenge_tier(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_challenge_tier(uuid, text) TO authenticated, service_role;

-- 3. claim_rank_reward
REVOKE EXECUTE ON FUNCTION public.claim_rank_reward(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_rank_reward(uuid, text) TO authenticated, service_role;

-- 4 & 5. complete_onboarding (both overloads)
REVOKE EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) TO authenticated, service_role;

-- 6. generate_daily_missions
REVOKE EXECUTE ON FUNCTION public.generate_daily_missions(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_daily_missions(uuid, text) TO authenticated, service_role;

-- 7. get_or_create_user_challenge_state
REVOKE EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(uuid, text) TO authenticated, service_role;

-- 8. handle_auth_user_deleted (internal trigger)
REVOKE EXECUTE ON FUNCTION public.handle_auth_user_deleted() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_auth_user_deleted() TO service_role;

-- 9. spend_currency
REVOKE EXECUTE ON FUNCTION public.spend_currency(uuid, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spend_currency(uuid, text, integer, text, text) TO authenticated, service_role;

-- ============================================================================
-- 4. Optimize 109 RLS Policies for InitPlan Query Optimization
-- ============================================================================
DO $$
DECLARE
    r RECORD;
    v_sql TEXT;
    v_qual TEXT;
    v_with_check TEXT;
    v_count INT := 0;
BEGIN
    FOR r IN
        SELECT schemaname, tablename, policyname, cmd, qual, with_check
        FROM pg_policies
        WHERE schemaname = 'public'
        AND (
            (qual LIKE '%auth.%' AND qual NOT LIKE '%( SELECT auth.%')
            OR (with_check LIKE '%auth.%' AND with_check NOT LIKE '%( SELECT auth.%')
        )
    LOOP
        v_qual := r.qual;
        v_with_check := r.with_check;

        IF v_qual IS NOT NULL THEN
            v_qual := replace(v_qual, 'auth.uid()', '(select auth.uid())');
            v_qual := replace(v_qual, 'auth.role()', '(select auth.role())');
            v_qual := replace(v_qual, 'auth.jwt()', '(select auth.jwt())');
        END IF;

        IF v_with_check IS NOT NULL THEN
            v_with_check := replace(v_with_check, 'auth.uid()', '(select auth.uid())');
            v_with_check := replace(v_with_check, 'auth.role()', '(select auth.role())');
            v_with_check := replace(v_with_check, 'auth.jwt()', '(select auth.jwt())');
        END IF;

        v_sql := 'ALTER POLICY ' || quote_ident(r.policyname) || ' ON ' || quote_ident(r.schemaname) || '.' || quote_ident(r.tablename);
        IF v_qual IS NOT NULL THEN
            v_sql := v_sql || ' USING (' || v_qual || ')';
        END IF;
        IF v_with_check IS NOT NULL THEN
            v_sql := v_sql || ' WITH CHECK (' || v_with_check || ')';
        END IF;

        EXECUTE v_sql;
        v_count := v_count + 1;
    END LOOP;
    RAISE NOTICE 'Optimized % policies to use InitPlan subqueries', v_count;
END $$;

COMMIT;
