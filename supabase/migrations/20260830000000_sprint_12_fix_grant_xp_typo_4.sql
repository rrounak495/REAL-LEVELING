CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id UUID,
    p_amount INT,
    p_reward_type TEXT DEFAULT 'xp',
    p_source TEXT DEFAULT 'system',
    p_source_id UUID DEFAULT NULL,
    p_occurrence_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_progression public.user_progression%ROWTYPE;
    v_mission public.user_missions%ROWTYPE;
    v_old_level INT;
    v_new_level INT;
    v_leveled_up BOOLEAN := false;
    v_expected_xp INT := p_amount;
BEGIN
    IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

    -- Strict XP Verification (Security Priority 1)
    IF p_source = 'mission' THEN
        SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'Mission not found'; END IF;
        IF NOT v_mission.is_completed THEN RAISE EXCEPTION 'Mission must be completed to claim XP'; END IF;
        v_expected_xp := v_mission.xp_reward;
    ELSIF p_source = 'streak' THEN
        v_expected_xp := 500;
    ELSIF p_source = 'daily_completion' THEN
        v_expected_xp := 300;
    END IF;

    -- Idempotency check via rewards_history
    IF p_occurrence_key IS NOT NULL THEN
        BEGIN
            INSERT INTO public.rewards_history (user_id, reward_type, source, source_id, occurrence_key, xp)
            VALUES (p_user_id, p_reward_type, p_source, p_source_id, p_occurrence_key, v_expected_xp);
        EXCEPTION WHEN unique_violation THEN
            RETURN jsonb_build_object('success', false, 'reason', 'Already claimed');
        END;
    END IF;

    -- Lock progression row
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Progression not found'; END IF;

    v_old_level := v_progression.current_level;

    -- Update XP securely
    UPDATE public.user_progression
    SET total_xp = total_xp + v_expected_xp,
        updated_at = now()
    WHERE id = p_user_id
    RETURNING * INTO v_progression;

    -- Calculate level (fix typo: required_total_xp)
    SELECT level INTO v_new_level
    FROM public.progression_levels
    WHERE required_total_xp <= v_progression.total_xp
    ORDER BY level DESC
    LIMIT 1;

    IF v_new_level > v_old_level THEN
        UPDATE public.user_progression SET current_level = v_new_level WHERE id = p_user_id;
        v_leveled_up := true;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_expected_xp,
        'new_total_xp', v_progression.total_xp,
        'leveled_up', v_leveled_up,
        'current_level', v_new_level
    );
END;
$$;