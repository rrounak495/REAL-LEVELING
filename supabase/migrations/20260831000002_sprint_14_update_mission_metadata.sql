-- 20260831000002_sprint_14_update_mission_metadata.sql

CREATE OR REPLACE FUNCTION public.update_mission_metadata(
    p_mission_id UUID,
    p_metadata JSONB,
    p_current_progress INT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF p_current_progress IS NOT NULL THEN
        UPDATE public.user_missions
        SET metadata = p_metadata,
            current_progress = p_current_progress,
            updated_at = NOW()
        WHERE id = p_mission_id AND user_id = auth.uid();
    ELSE
        UPDATE public.user_missions
        SET metadata = p_metadata,
            updated_at = NOW()
        WHERE id = p_mission_id AND user_id = auth.uid();
    END IF;
END;
$$;
