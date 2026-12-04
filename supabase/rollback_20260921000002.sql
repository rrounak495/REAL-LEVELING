-- Rollback: rollback_20260921000002.sql
-- Description: Revert user_missions trigger

CREATE OR REPLACE FUNCTION public.protect_user_missions_system_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF OLD.mission_type != 'personal' THEN
            RAISE EXCEPTION 'Direct update of system missions is prohibited. Use complete_mission RPC.';
        END IF;
        IF NEW.is_completed IS DISTINCT FROM OLD.is_completed AND NEW.is_completed = true THEN
            RAISE EXCEPTION 'Direct completion of missions is prohibited. Use complete_mission RPC.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_user_missions_system_columns ON public.user_missions;
CREATE TRIGGER trg_protect_user_missions_system_columns
    BEFORE UPDATE ON public.user_missions
    FOR EACH ROW
    EXECUTE FUNCTION public.protect_user_missions_system_columns();
