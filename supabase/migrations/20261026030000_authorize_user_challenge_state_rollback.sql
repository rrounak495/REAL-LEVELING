-- Rollback Migration: 20261026030000_authorize_user_challenge_state_rollback.sql
-- Purpose: Restore previous definition of get_or_create_user_challenge_state

CREATE OR REPLACE FUNCTION public.get_or_create_user_challenge_state(
    p_user_id UUID,
    p_desired_tier TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_state public.user_challenge_state%ROWTYPE;
    v_profile_tier TEXT;
    v_chosen_tier TEXT;
    v_onboarding_status TEXT;
BEGIN
    SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'user_id', v_state.user_id,
            'tier', v_state.tier,
            'current_cycle', v_state.current_cycle,
            'current_day', v_state.current_day,
            'day_status', v_state.day_status,
            'current_day_started_at', v_state.current_day_started_at,
            'last_completed_at', v_state.last_completed_at,
            'cycle_started_at', v_state.cycle_started_at,
            'cycle_completed_at', v_state.cycle_completed_at,
            'requires_tier_selection', false
        );
    END IF;

    SELECT fitness_experience, onboarding_status 
    INTO v_profile_tier, v_onboarding_status
    FROM public.profiles 
    WHERE id = p_user_id;

    v_chosen_tier := lower(COALESCE(p_desired_tier, v_profile_tier, ''));
    IF v_chosen_tier = 'advanced' THEN
        v_chosen_tier := 'experienced';
    END IF;

    IF v_chosen_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
        IF v_onboarding_status = 'COMPLETED' THEN
            v_chosen_tier := 'beginner';
        ELSE
            RETURN jsonb_build_object(
                'success', false,
                'requires_tier_selection', true,
                'message', 'User must select fitness experience tier in onboarding'
            );
        END IF;
    END IF;

    INSERT INTO public.user_challenge_state (
        user_id, tier, current_cycle, current_day, day_status, current_day_started_at, cycle_started_at, created_at, updated_at
    ) VALUES (
        p_user_id, v_chosen_tier, 1, 1, 'in_progress', now(), now(), now(), now()
    )
    ON CONFLICT (user_id) DO NOTHING
    RETURNING * INTO v_state;

    IF v_state.user_id IS NULL THEN
        SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', v_state.user_id,
        'tier', v_state.tier,
        'current_cycle', v_state.current_cycle,
        'current_day', v_state.current_day,
        'day_status', v_state.day_status,
        'current_day_started_at', v_state.current_day_started_at,
        'last_completed_at', v_state.last_completed_at,
        'cycle_started_at', v_state.cycle_started_at,
        'cycle_completed_at', v_state.cycle_completed_at,
        'requires_tier_selection', false
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(UUID, TEXT) TO authenticated, service_role, anon;
