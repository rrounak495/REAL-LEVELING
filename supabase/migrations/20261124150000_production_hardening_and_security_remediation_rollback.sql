-- Rollback Migration: 20261124150000_production_hardening_and_security_remediation_rollback.sql
-- Description: Rollback script for production hardening and security remediation

BEGIN;

-- 1. Rollback global_leaderboard
ALTER VIEW public.global_leaderboard RESET (security_barrier);
GRANT SELECT ON public.global_leaderboard TO anon;

-- 2. Rollback search_path on 7 functions
ALTER FUNCTION public.handle_updated_at() RESET search_path;
ALTER FUNCTION public.handle_user_missions_updated_at() RESET search_path;
ALTER FUNCTION public.handle_user_stats_updated_at() RESET search_path;
ALTER FUNCTION public.update_system_updated_at_column() RESET search_path;
ALTER FUNCTION public.protect_profile_system_columns() RESET search_path;
ALTER FUNCTION public.protect_user_skills_system_columns() RESET search_path;
ALTER FUNCTION public.test_ping() RESET search_path;

-- 3. Rollback execute grants on RPC functions
GRANT EXECUTE ON FUNCTION public.change_challenge_tier(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.claim_rank_reward(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) TO anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) TO anon;
GRANT EXECUTE ON FUNCTION public.generate_daily_missions(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(uuid, text) TO anon;
GRANT EXECUTE ON FUNCTION public.spend_currency(uuid, text, integer, text, text) TO anon;

COMMIT;
