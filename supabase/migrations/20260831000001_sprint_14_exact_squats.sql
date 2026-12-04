CREATE OR REPLACE FUNCTION public.generate_daily_missions(p_user_id UUID, p_experience_level TEXT DEFAULT 'BEGINNER')
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_today DATE := current_date;
    v_count INT;
    v_gym_metadata JSONB;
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

    -- Generate gym metadata based on exact user requirements:
    -- Beginner: Push-ups(10), Sit-ups(10), Squats(20)
    -- Intermediate: Push-ups(20), Sit-ups(25), Squats(30)
    -- Advanced: Push-ups(40), Sit-ups(50), Squats(50)
    IF p_experience_level ILIKE 'advanced' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "40 reps", "xp": 30}, {"name": "Sit-ups", "reps": "50 reps", "xp": 40}, {"name": "Squats", "reps": "50 reps", "xp": 30}]}'::jsonb;
    ELSIF p_experience_level ILIKE 'intermediate' THEN
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "20 reps", "xp": 20}, {"name": "Sit-ups", "reps": "25 reps", "xp": 20}, {"name": "Squats", "reps": "30 reps", "xp": 10}]}'::jsonb;
    ELSE
        v_gym_metadata := '{"tasks": [{"name": "Push-ups", "reps": "10 reps", "xp": 20}, {"name": "Sit-ups", "reps": "10 reps", "xp": 20}, {"name": "Squats", "reps": "20 reps", "xp": 10}]}'::jsonb;
    END IF;

    -- Insert Foundation System Missions
    INSERT INTO public.user_missions (
        user_id, title, description, category, mission_type, difficulty, rarity, xp_reward, required_count, expires_at, metadata
    ) VALUES 
    (
        p_user_id, 'Daily Workout', 'Complete your daily workout session.', 'FITNESS', 'system', p_experience_level, 'common', 50, 1, NOW() + INTERVAL '1 day',
        v_gym_metadata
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