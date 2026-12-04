-- ============================================================================
-- Rollback Migration: rollback_20261120000000_production_incident_hotfix.sql
-- Description: Rollback script for 20261120000000_production_incident_backward_compatibility_hotfix.sql
-- ============================================================================

BEGIN;

-- Drop newly added policies
DROP POLICY IF EXISTS "Users can insert own mission completions" ON public.user_mission_completions;
DROP POLICY IF EXISTS "Users can delete own mission completions" ON public.user_mission_completions;

-- Drop RPCs added in hotfix
DROP FUNCTION IF EXISTS public.rollover_user_recurring_tasks(UUID);
DROP FUNCTION IF EXISTS public.get_daily_challenge_missions(UUID);
DROP FUNCTION IF EXISTS public.sync_daily_activity(UUID, DATE, INTEGER, NUMERIC, INTEGER, INTEGER);

-- Drop user_daily_activity policies and table
DROP POLICY IF EXISTS "Users can view their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can insert their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can update their own daily activity" ON public.user_daily_activity;
DROP TABLE IF EXISTS public.user_daily_activity;

-- Drop index and column on profiles
DROP INDEX IF EXISTS public.idx_profiles_hide_profile_from_friends;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS hide_profile_from_friends;

COMMIT;
