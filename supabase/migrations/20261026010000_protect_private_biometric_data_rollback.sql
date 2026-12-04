-- Rollback Migration: 20261026010000_protect_private_biometric_data_rollback.sql
-- Purpose: Restore previous profile schema constraints without exposing private biometrics

-- 1. Drop trigger and helper function FIRST so updates are not intercepted/masked
DROP TRIGGER IF EXISTS trg_sync_profile_biometrics ON public.profiles;
DROP FUNCTION IF EXISTS public.sync_profile_biometrics_to_private_store();
DROP FUNCTION IF EXISTS public.get_my_biometrics();

-- 2. Archive biometric data safely to a private admin-only backup table before dropping user_biometrics,
--    ensuring private weights are preserved but NEVER re-exposed to the world-readable public.profiles table.
CREATE TABLE IF NOT EXISTS public._archived_user_biometrics AS
SELECT * FROM public.user_biometrics;
ALTER TABLE public._archived_user_biometrics ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public._archived_user_biometrics FROM anon, public, authenticated;
GRANT ALL ON TABLE public._archived_user_biometrics TO service_role;

-- 3. Restore non-sensitive operational columns (training_location and available_daily_time)
--    to public.profiles to satisfy schema constraints, but KEEP private weights NULL in profiles.
UPDATE public.profiles p
SET training_location = COALESCE(b.training_location, 'home'),
    available_daily_time = COALESCE(b.available_daily_time, 30)
FROM public.user_biometrics b
WHERE p.id = b.user_id;

-- Ensure no nulls exist before restoring NOT NULL
UPDATE public.profiles
SET training_location = 'home'
WHERE training_location IS NULL;

UPDATE public.profiles
SET available_daily_time = 30
WHERE available_daily_time IS NULL;

ALTER TABLE public.profiles ALTER COLUMN training_location SET NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN available_daily_time SET NOT NULL;

-- 4. Drop user_biometrics table
DROP TABLE IF EXISTS public.user_biometrics CASCADE;

