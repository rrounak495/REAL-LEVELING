-- Migration: 20260908000001_harden_functions_and_enable_rls.sql
-- Fix P2 security issues: harden search_path, add authorization guard, enable RLS, and add bucket limits

-- 1. Harden 4 SECURITY DEFINER functions with search_path = 'public'
ALTER FUNCTION public.add_daily_progress(uuid, integer) SET search_path = 'public';
ALTER FUNCTION public.claim_daily_chest(uuid) SET search_path = 'public';
ALTER FUNCTION public.generate_daily_missions(uuid, text) SET search_path = 'public';
ALTER FUNCTION public.mark_guide_completed(text) SET search_path = 'public';

-- 2. Recreate dev_reset_onboarding with authorization guard & search_path
CREATE OR REPLACE FUNCTION public.dev_reset_onboarding(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    -- Authorization guard: users can only reset their own onboarding state
    IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: cannot reset another user''s onboarding';
    END IF;

    -- Delete all first use guides
    DELETE FROM public.first_use_guides WHERE user_id = p_user_id;
    
    -- Reset profile onboarding status
    UPDATE public.profiles
    SET onboarding_completed_at = NULL,
        fitness_experience = 'beginner',
        training_location = 'home',
        available_daily_time = 30
    WHERE id = p_user_id;

    -- Reset system moments viewed state
    UPDATE public.system_moments_queue
    SET is_viewed = false
    WHERE user_id = p_user_id;
END;
$$;

-- 3. Enable RLS on progression_levels and rank_tiers
ALTER TABLE public.progression_levels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Progression levels are viewable by everyone" ON public.progression_levels;
CREATE POLICY "Progression levels are viewable by everyone"
ON public.progression_levels
FOR SELECT
USING (true);

ALTER TABLE public.rank_tiers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Rank tiers are viewable by everyone" ON public.rank_tiers;
CREATE POLICY "Rank tiers are viewable by everyone"
ON public.rank_tiers
FOR SELECT
USING (true);

-- 4. Set file size limit and allowed MIME types for feed_images bucket
UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
WHERE id = 'feed_images';
