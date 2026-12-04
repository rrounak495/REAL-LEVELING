-- Migration: 20261023190000_user_daily_activity_pedometer_system.sql
-- Description: Idempotent user daily activity tracking table and synchronization RPC with strict RLS

CREATE TABLE IF NOT EXISTS public.user_daily_activity (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    activity_date DATE NOT NULL,
    steps INTEGER NOT NULL DEFAULT 0 CHECK (steps >= 0),
    distance_km NUMERIC(8, 2) NOT NULL DEFAULT 0.00 CHECK (distance_km >= 0),
    active_minutes INTEGER NOT NULL DEFAULT 0 CHECK (active_minutes >= 0),
    workouts_count INTEGER NOT NULL DEFAULT 0 CHECK (workouts_count >= 0),
    source TEXT NOT NULL DEFAULT 'device_pedometer',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT user_daily_activity_user_date_uniq UNIQUE (user_id, activity_date)
);

-- Enable RLS
ALTER TABLE public.user_daily_activity ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Users can view their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can insert their own daily activity" ON public.user_daily_activity;
DROP POLICY IF EXISTS "Users can update their own daily activity" ON public.user_daily_activity;

-- RLS Policies strictly scoped to auth.uid()
CREATE POLICY "Users can view their own daily activity"
    ON public.user_daily_activity
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own daily activity"
    ON public.user_daily_activity
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own daily activity"
    ON public.user_daily_activity
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_user_daily_activity_user_date
    ON public.user_daily_activity (user_id, activity_date DESC);

-- RPC for secure, idempotent sync
CREATE OR REPLACE FUNCTION public.sync_daily_activity(
    p_user_id UUID,
    p_date DATE,
    p_steps INTEGER,
    p_distance_km NUMERIC,
    p_active_minutes INTEGER,
    p_workouts INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_record public.user_daily_activity%ROWTYPE;
BEGIN
    -- Security Check: authenticated user can only modify their own activity
    IF auth.uid() IS NULL OR auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: caller must be authenticated as user %', p_user_id;
    END IF;

    -- Upsert daily record idempotently, always keeping highest verified reading
    INSERT INTO public.user_daily_activity (
        user_id,
        activity_date,
        steps,
        distance_km,
        active_minutes,
        workouts_count,
        updated_at
    )
    VALUES (
        p_user_id,
        p_date,
        GREATEST(0, COALESCE(p_steps, 0)),
        GREATEST(0.00, COALESCE(p_distance_km, 0.00)),
        GREATEST(0, COALESCE(p_active_minutes, 0)),
        GREATEST(0, COALESCE(p_workouts, 0)),
        timezone('utc'::text, now())
    )
    ON CONFLICT (user_id, activity_date)
    DO UPDATE SET
        steps = GREATEST(public.user_daily_activity.steps, EXCLUDED.steps),
        distance_km = GREATEST(public.user_daily_activity.distance_km, EXCLUDED.distance_km),
        active_minutes = GREATEST(public.user_daily_activity.active_minutes, EXCLUDED.active_minutes),
        workouts_count = GREATEST(public.user_daily_activity.workouts_count, EXCLUDED.workouts_count),
        updated_at = timezone('utc'::text, now())
    RETURNING * INTO v_record;

    RETURN jsonb_build_object(
        'success', true,
        'activity_date', v_record.activity_date,
        'steps', v_record.steps,
        'distance_km', v_record.distance_km,
        'active_minutes', v_record.active_minutes,
        'workouts_count', v_record.workouts_count,
        'updated_at', v_record.updated_at
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_daily_activity(UUID, DATE, INTEGER, NUMERIC, INTEGER, INTEGER) TO authenticated;
