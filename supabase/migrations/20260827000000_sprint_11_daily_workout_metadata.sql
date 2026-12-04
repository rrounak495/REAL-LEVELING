ALTER TABLE public.user_missions ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Drop and recreate to match new signature if necessary (though we aren't changing the signature)
CREATE OR REPLACE FUNCTION public.generate_daily_missions(p_user_id UUID, p_experience_level TEXT DEFAULT 'BEGINNER')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today DATE := current_date;
    v_count INT;
BEGIN
    -- Idempotency check: Have we generated system missions for this user today?
    SELECT count(*) INTO v_count
    FROM public.user_missions
    WHERE user_id = p_user_id 
      AND mission_type = 'system'
      AND date(created_at) = v_today;

    IF v_count > 0 THEN
        RETURN; -- Already generated for today
    END IF;

    -- Insert Foundation System Missions with updated metadata to include explicit tasks for Push-ups & Sit-ups
    INSERT INTO public.user_missions (
        user_id, title, description, category, mission_type, difficulty, rarity, xp_reward, required_count, expires_at, metadata
    ) VALUES 
    (
        p_user_id, 'Daily Workout', 'Complete your daily workout session.', 'FITNESS', 'system', p_experience_level, 'common', 50, 1, NOW() + INTERVAL '1 day',
        '{"tasks": [{"name": "Push-ups", "reps": "10 reps", "xp": 30}, {"name": "Sit-ups", "reps": "10 reps", "xp": 30}]}'::jsonb
    ),
    (
        p_user_id, 'Deep Work', 'Focus on your most important cognitive task for 60 minutes.', 'WORK', 'system', 'Medium', 'common', 40, 1, NOW() + INTERVAL '1 day', '{}'::jsonb
    ),
    (
        p_user_id, 'Hydration', 'Drink 3 liters of water.', 'HEALTH', 'system', 'Easy', 'common', 20, 1, NOW() + INTERVAL '1 day', '{}'::jsonb
    ),
    (
        p_user_id, 'Recovery', 'Stretch for 10 minutes.', 'RECOVERY', 'system', 'Easy', 'common', 20, 1, NOW() + INTERVAL '1 day', '{}'::jsonb
    ),
    (
        p_user_id, 'Mindfulness', 'Meditate for 15 minutes.', 'MINDFULNESS', 'system', 'Easy', 'common', 25, 1, NOW() + INTERVAL '1 day', '{}'::jsonb
    ),
    (
        p_user_id, 'Consistency', 'Complete all other foundation missions today.', 'SYSTEM', 'system', 'Medium', 'common', 50, 1, NOW() + INTERVAL '1 day', '{}'::jsonb
    );
END;
$$;