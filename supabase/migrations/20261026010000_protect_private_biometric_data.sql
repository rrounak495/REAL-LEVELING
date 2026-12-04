-- Migration: 20261026010000_protect_private_biometric_data.sql
-- Security Finding: SEC-03 (Private Profile and Biometric Data Protection)
-- Purpose: Decouple sensitive body weight metrics, training location, and private lifestyle data into an owner-restricted
--          table (public.user_biometrics) with strict RLS (auth.uid() = user_id), preventing
--          unauthorized cross-user data scraping via the open public.profiles SELECT policy.

-- 1. Create dedicated private user_biometrics table
CREATE TABLE IF NOT EXISTS public.user_biometrics (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    current_weight_kg NUMERIC,
    goal_weight_kg NUMERIC,
    training_location TEXT NOT NULL DEFAULT 'home',
    available_daily_time INT NOT NULL DEFAULT 30,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Enable Row-Level Security
ALTER TABLE public.user_biometrics ENABLE ROW LEVEL SECURITY;

-- 3. Strict RLS Policies: ONLY the resource owner can view, insert, or update their biometrics
DROP POLICY IF EXISTS "Users can view own biometrics" ON public.user_biometrics;
CREATE POLICY "Users can view own biometrics"
    ON public.user_biometrics
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own biometrics" ON public.user_biometrics;
CREATE POLICY "Users can insert own biometrics"
    ON public.user_biometrics
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own biometrics" ON public.user_biometrics;
CREATE POLICY "Users can update own biometrics"
    ON public.user_biometrics
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- 4. Restrict table privileges to authenticated and service_role; revoke from anon
REVOKE ALL ON TABLE public.user_biometrics FROM anon, public;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_biometrics TO authenticated, service_role;

-- 5. Safe historical backfill: migrate existing profile biometrics to user_biometrics
INSERT INTO public.user_biometrics (
    user_id,
    current_weight_kg,
    goal_weight_kg,
    training_location,
    available_daily_time,
    created_at,
    updated_at
)
SELECT 
    p.id,
    p.current_weight_kg,
    p.goal_weight_kg,
    COALESCE(p.training_location, 'home'),
    COALESCE(p.available_daily_time, 30),
    COALESCE(p.created_at, now()),
    now()
FROM public.profiles p
ON CONFLICT (user_id) DO UPDATE SET
    current_weight_kg = COALESCE(EXCLUDED.current_weight_kg, public.user_biometrics.current_weight_kg),
    goal_weight_kg = COALESCE(EXCLUDED.goal_weight_kg, public.user_biometrics.goal_weight_kg),
    training_location = EXCLUDED.training_location,
    available_daily_time = EXCLUDED.available_daily_time,
    updated_at = now();

-- 6. Sanitize public.profiles: drop NOT NULL on private fields, then clear private metrics so REST queries return NULL
ALTER TABLE public.profiles ALTER COLUMN training_location DROP NOT NULL;
ALTER TABLE public.profiles ALTER COLUMN available_daily_time DROP NOT NULL;

UPDATE public.profiles
SET current_weight_kg = NULL,
    goal_weight_kg = NULL,
    training_location = NULL,
    available_daily_time = NULL
WHERE current_weight_kg IS NOT NULL 
   OR goal_weight_kg IS NOT NULL 
   OR training_location IS NOT NULL 
   OR available_daily_time IS NOT NULL;

-- 7. Add synchronization trigger: when complete_onboarding or profile updates set private metrics,
--    automatically reflect into user_biometrics and sanitize profiles to prevent public exposure.
CREATE OR REPLACE FUNCTION public.sync_profile_biometrics_to_private_store()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF (NEW.training_location IS NOT NULL OR NEW.available_daily_time IS NOT NULL OR 
        NEW.current_weight_kg IS NOT NULL OR NEW.goal_weight_kg IS NOT NULL) THEN
        
        INSERT INTO public.user_biometrics (
            user_id,
            current_weight_kg,
            goal_weight_kg,
            training_location,
            available_daily_time,
            updated_at
        )
        VALUES (
            NEW.id,
            NEW.current_weight_kg,
            NEW.goal_weight_kg,
            COALESCE(NEW.training_location, 'home'),
            COALESCE(NEW.available_daily_time, 30),
            now()
        )
        ON CONFLICT (user_id) DO UPDATE SET
            current_weight_kg = COALESCE(EXCLUDED.current_weight_kg, public.user_biometrics.current_weight_kg),
            goal_weight_kg = COALESCE(EXCLUDED.goal_weight_kg, public.user_biometrics.goal_weight_kg),
            training_location = COALESCE(EXCLUDED.training_location, public.user_biometrics.training_location),
            available_daily_time = COALESCE(EXCLUDED.available_daily_time, public.user_biometrics.available_daily_time),
            updated_at = now();

        -- Mask private attributes so they are never retained in the public profiles table
        NEW.current_weight_kg := NULL;
        NEW.goal_weight_kg := NULL;
        NEW.training_location := NULL;
        NEW.available_daily_time := NULL;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_profile_biometrics ON public.profiles;
CREATE TRIGGER trg_sync_profile_biometrics
    BEFORE INSERT OR UPDATE OF training_location, available_daily_time, current_weight_kg, goal_weight_kg ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_profile_biometrics_to_private_store();

-- 8. Owner-only RPC for querying personal biometrics
CREATE OR REPLACE FUNCTION public.get_my_biometrics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_bio public.user_biometrics%ROWTYPE;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: Caller must be authenticated';
    END IF;

    SELECT * INTO v_bio FROM public.user_biometrics WHERE user_id = auth.uid();

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'current_weight_kg', null,
            'goal_weight_kg', null,
            'training_location', 'home',
            'available_daily_time', 30
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'current_weight_kg', v_bio.current_weight_kg,
        'goal_weight_kg', v_bio.goal_weight_kg,
        'training_location', v_bio.training_location,
        'available_daily_time', v_bio.available_daily_time,
        'updated_at', v_bio.updated_at
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_my_biometrics() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_biometrics() TO authenticated, service_role;
