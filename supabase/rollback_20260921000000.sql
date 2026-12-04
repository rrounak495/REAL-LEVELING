-- ==============================================================================
-- ROLLBACK SCRIPT: 20260921000000_security_remediation_and_lockdown.sql
-- Description: Restores previous function definitions, triggers, and grants
-- ==============================================================================

-- 1. Drop complete_onboarding RPC
DROP FUNCTION IF EXISTS public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]);

-- 2. Drop column protection triggers
DROP TRIGGER IF EXISTS trg_protect_profile_system_columns ON public.profiles;
DROP FUNCTION IF EXISTS public.protect_profile_system_columns();

DROP TRIGGER IF EXISTS trg_protect_user_skills_system_columns ON public.user_skills;
DROP FUNCTION IF EXISTS public.protect_user_skills_system_columns();

DROP TRIGGER IF EXISTS trg_protect_user_missions_system_columns ON public.user_missions;
DROP FUNCTION IF EXISTS public.protect_user_missions_system_columns();

DROP TRIGGER IF EXISTS trg_protect_avatar_configs_equipment ON public.avatar_configs;
DROP FUNCTION IF EXISTS public.protect_avatar_configs_equipment();

-- 3. Restore table grants
GRANT ALL ON TABLE public.user_progression TO authenticated, anon;
GRANT ALL ON TABLE public.user_stats TO authenticated, anon;

-- 4. Restore EXECUTE on grant_xp & dev_reset_onboarding
GRANT EXECUTE ON FUNCTION public.grant_xp TO authenticated, anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.dev_reset_onboarding TO authenticated, anon, PUBLIC;

-- 5. Restore default privileges
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO PUBLIC, anon, authenticated;
