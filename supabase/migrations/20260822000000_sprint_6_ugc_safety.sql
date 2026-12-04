-- Migration: 20260822000000_sprint_6_ugc_safety.sql
-- Purpose: Support for UGC Safety Requirements (Reports, Blocking)

-- 1. Create user_blocks table
CREATE TABLE IF NOT EXISTS public.user_blocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    UNIQUE(blocker_id, blocked_id)
);

-- Ensure user cannot block themselves
ALTER TABLE public.user_blocks ADD CONSTRAINT check_self_block CHECK (blocker_id != blocked_id);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own blocks"
    ON public.user_blocks
    FOR ALL
    USING (auth.uid() = blocker_id)
    WITH CHECK (auth.uid() = blocker_id);

-- 2. Create user_reports table
CREATE TYPE report_reason AS ENUM ('spam', 'inappropriate', 'harassment', 'other');

CREATE TABLE IF NOT EXISTS public.user_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    reported_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    reported_post_id UUID REFERENCES public.feed_posts(id) ON DELETE CASCADE,
    reason report_reason NOT NULL,
    details TEXT,
    status TEXT DEFAULT 'pending' NOT NULL, -- pending, reviewed, dismissed, acted
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    CHECK (reported_user_id IS NOT NULL OR reported_post_id IS NOT NULL)
);

ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create their own reports"
    ON public.user_reports
    FOR INSERT
    WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can view their own reports"
    ON public.user_reports
    FOR SELECT
    USING (auth.uid() = reporter_id);

-- 3. Block Users from Feed Query 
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
