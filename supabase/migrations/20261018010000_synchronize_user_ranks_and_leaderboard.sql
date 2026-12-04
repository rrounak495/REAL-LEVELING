-- ==============================================================================
-- MIGRATION: 20261018010000_synchronize_user_ranks_and_leaderboard.sql
-- PURPOSE: Authoritative Global User Rank Synchronization (R1–R8)
--          1. Synchronize user_progression.current_level with authoritative progression_levels
--          2. Evaluate milestone rewards (Level 6 Builder's Surprise Chest) for eligible users
--          3. Enhance global_leaderboard view with rank_code and rank_name
--          4. Ensure get_user_global_rank RPC returns rank_code and rank_name
-- ==============================================================================

-- 1. SYNCHRONIZE EXISTING USER LEVELS WITH AUTHORITATIVE FORMULA SEEDED IN progression_levels
UPDATE public.user_progression p
SET current_level = pl.level,
    updated_at = now()
FROM (
    SELECT p2.id, (
        SELECT COALESCE(level, 1)
        FROM public.progression_levels
        WHERE required_total_xp <= p2.total_xp
        ORDER BY level DESC
        LIMIT 1
    ) AS level
    FROM public.user_progression p2
) pl
WHERE p.id = pl.id AND p.current_level IS DISTINCT FROM pl.level;

-- 2. EVALUATE MILESTONE REWARDS FOR USERS QUALIFIED FOR LEVEL 6+ OR 20+
DO $$
DECLARE
    u RECORD;
BEGIN
    FOR u IN SELECT id FROM public.user_progression WHERE current_level >= 6 LOOP
        PERFORM public.evaluate_level_milestones(u.id);
    END LOOP;
END;
$$;

-- 3. ENHANCE global_leaderboard VIEW TO INCLUDE AUTHORITATIVE rank_code AND rank_name
CREATE OR REPLACE VIEW public.global_leaderboard AS
SELECT 
    p.id AS user_id,
    pr.username,
    pr.avatar_url,
    p.total_xp,
    p.current_level,
    p.updated_at,
    dense_rank() OVER (ORDER BY p.total_xp DESC) AS "position",
    CASE 
        WHEN p.current_level >= 151 THEN 'R8'
        WHEN p.current_level >= 106 THEN 'R7'
        WHEN p.current_level >= 76  THEN 'R6'
        WHEN p.current_level >= 51  THEN 'R5'
        WHEN p.current_level >= 31  THEN 'R4'
        WHEN p.current_level >= 16  THEN 'R3'
        WHEN p.current_level >= 6   THEN 'R2'
        ELSE 'R1'
    END AS rank_code,
    CASE 
        WHEN p.current_level >= 151 THEN 'Legend'
        WHEN p.current_level >= 106 THEN 'Master'
        WHEN p.current_level >= 76  THEN 'Elite'
        WHEN p.current_level >= 51  THEN 'Advanced'
        WHEN p.current_level >= 31  THEN 'Achiever'
        WHEN p.current_level >= 16  THEN 'Grinder'
        WHEN p.current_level >= 6   THEN 'Builder'
        ELSE 'Starter'
    END AS rank_name
FROM public.user_progression p
JOIN public.profiles pr ON p.id = pr.id
ORDER BY p.total_xp DESC;

GRANT SELECT ON public.global_leaderboard TO authenticated, anon;

-- 4. ENSURE get_user_global_rank RPC INCLUDES rank_name AND MATCHES CANONICAL TIERS
CREATE OR REPLACE FUNCTION public.get_user_global_rank(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_users INT;
    v_user_xp INT;
    v_user_level INT;
    v_rank INT;
    v_percentile NUMERIC;
    v_tier TEXT;
    v_rank_code TEXT;
    v_rank_name TEXT;
BEGIN
    -- Get user XP and authoritative level
    SELECT total_xp, COALESCE(current_level, 1) 
    INTO v_user_xp, v_user_level 
    FROM public.user_progression 
    WHERE id = p_user_id;
    
    IF v_user_xp IS NULL THEN
        RETURN jsonb_build_object(
            'rank', 0, 
            'tier', 'STARTER', 
            'rank_code', 'R1', 
            'rank_name', 'Starter',
            'percentile', 0, 
            'level', 1
        );
    END IF;

    -- Count total users (for percentile)
    SELECT count(*) INTO v_total_users FROM public.user_progression;

    -- Calculate Rank (Count users with strictly more XP, + 1)
    SELECT count(*) + 1 INTO v_rank FROM public.user_progression WHERE total_xp > v_user_xp;

    -- Calculate Percentile
    IF v_total_users <= 1 THEN
        v_percentile := 100.0;
    ELSE
        v_percentile := ((v_total_users - v_rank)::NUMERIC / v_total_users::NUMERIC) * 100.0;
    END IF;

    -- Derive Canonical Rank Tier & Code strictly from authoritative current_level:
    -- R1 Starter: 1–5, R2 Builder: 6–15, R3 Grinder: 16–30, R4 Achiever: 31–50,
    -- R5 Advanced: 51–75, R6 Elite: 76–105, R7 Master: 106–150, R8 Legend: 151+
    IF v_user_level >= 151 THEN
        v_tier := 'LEGEND';
        v_rank_code := 'R8';
        v_rank_name := 'Legend';
    ELSIF v_user_level >= 106 THEN
        v_tier := 'MASTER';
        v_rank_code := 'R7';
        v_rank_name := 'Master';
    ELSIF v_user_level >= 76 THEN
        v_tier := 'ELITE';
        v_rank_code := 'R6';
        v_rank_name := 'Elite';
    ELSIF v_user_level >= 51 THEN
        v_tier := 'ADVANCED';
        v_rank_code := 'R5';
        v_rank_name := 'Advanced';
    ELSIF v_user_level >= 31 THEN
        v_tier := 'ACHIEVER';
        v_rank_code := 'R4';
        v_rank_name := 'Achiever';
    ELSIF v_user_level >= 16 THEN
        v_tier := 'GRINDER';
        v_rank_code := 'R3';
        v_rank_name := 'Grinder';
    ELSIF v_user_level >= 6 THEN
        v_tier := 'BUILDER';
        v_rank_code := 'R2';
        v_rank_name := 'Builder';
    ELSIF v_user_level >= 1 THEN
        v_tier := 'STARTER';
        v_rank_code := 'R1';
        v_rank_name := 'Starter';
    ELSE
        v_tier := 'UNSTARTED';
        v_rank_code := 'R0';
        v_rank_name := 'Unstarted';
    END IF;

    RETURN jsonb_build_object(
        'rank', v_rank,
        'percentile', ROUND(v_percentile, 2),
        'tier', v_tier,
        'rank_code', v_rank_code,
        'rank_name', v_rank_name,
        'level', v_user_level
    );
END;
$$;
