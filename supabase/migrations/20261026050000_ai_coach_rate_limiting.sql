-- Migration: 20261026050000_ai_coach_rate_limiting.sql
-- Security Finding: SEC-08 (Distributed AI Coach Rate Limiting)
-- Purpose: Implement a PostgreSQL-backed sliding window rate limiter for the AI Coach Edge Function,
--          synchronizing rate-limit state across all distributed serverless isolates.

-- 1. Create user_ai_rate_limits table
CREATE TABLE IF NOT EXISTS public.user_ai_rate_limits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for high-performance window counts
CREATE INDEX IF NOT EXISTS idx_user_ai_rate_limits_user_time 
ON public.user_ai_rate_limits(user_id, request_timestamp DESC);

-- Enable RLS
ALTER TABLE public.user_ai_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage own rate limits" ON public.user_ai_rate_limits;
CREATE POLICY "Users can manage own rate limits"
    ON public.user_ai_rate_limits FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

GRANT ALL ON TABLE public.user_ai_rate_limits TO authenticated, service_role;
REVOKE ALL ON TABLE public.user_ai_rate_limits FROM anon, public;

-- 2. Atomic sliding-window rate limit checker
CREATE OR REPLACE FUNCTION public.check_and_record_ai_rate_limit(
    p_max_requests INT DEFAULT 15,
    p_window_seconds INT DEFAULT 60
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_user_id UUID;
    v_recent_count INT;
    v_window_start TIMESTAMPTZ;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RETURN jsonb_build_object('allowed', false, 'error', 'Unauthenticated');
    END IF;

    v_window_start := now() - (p_window_seconds || ' seconds')::INTERVAL;

    -- Opportunistic cleanup of expired timestamps (> 5 minutes old)
    DELETE FROM public.user_ai_rate_limits
    WHERE user_id = v_user_id AND request_timestamp < (now() - INTERVAL '5 minutes');

    -- Count requests in active sliding window
    SELECT COUNT(*) INTO v_recent_count
    FROM public.user_ai_rate_limits
    WHERE user_id = v_user_id AND request_timestamp >= v_window_start;

    IF v_recent_count >= p_max_requests THEN
        RETURN jsonb_build_object(
            'allowed', false,
            'current_count', v_recent_count,
            'max_requests', p_max_requests,
            'window_seconds', p_window_seconds
        );
    END IF;

    -- Record current request
    INSERT INTO public.user_ai_rate_limits (user_id, request_timestamp)
    VALUES (v_user_id, now());

    RETURN jsonb_build_object(
        'allowed', true,
        'current_count', v_recent_count + 1,
        'max_requests', p_max_requests,
        'window_seconds', p_window_seconds
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_and_record_ai_rate_limit(INT, INT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.check_and_record_ai_rate_limit(INT, INT) TO authenticated, service_role;
