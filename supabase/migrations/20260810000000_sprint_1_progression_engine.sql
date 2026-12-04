-- Sprint 1: Configuration-Driven Unified Progression Engine
-- 1. Configuration Tables
CREATE TABLE IF NOT EXISTS public.progression_levels (
    level INT PRIMARY KEY,
    required_total_xp INT NOT NULL
);

-- Seed Level 1 to 10 (Chapter 1: 21-day journey)
-- IMPORTANT BALANCING DECISION: These XP values are placeholders for the 21-day journey.
-- To be finalized by product design.
INSERT INTO public.progression_levels (level, required_total_xp) VALUES
    (1, 0),
    (2, 500),
    (3, 1200),
    (4, 2100),
    (5, 3300),
    (6, 4800),
    (7, 6600),
    (8, 8800),
    (9, 11500),
    (10, 15000)
ON CONFLICT (level) DO UPDATE SET required_total_xp = EXCLUDED.required_total_xp;

CREATE TABLE IF NOT EXISTS public.rank_tiers (
    tier_name TEXT PRIMARY KEY,
    min_percentile NUMERIC NOT NULL
);

-- Seed Hunter Tiers
INSERT INTO public.rank_tiers (tier_name, min_percentile) VALUES
    ('Bronze Hunter', 0.0),      -- Bottom 75%
    ('Silver Hunter', 75.0),     -- Top 25%
    ('Gold Hunter', 90.0),       -- Top 10%
    ('Platinum Hunter', 97.0),   -- Top 3%
    ('Diamond Hunter', 99.0)     -- Top 1%
ON CONFLICT (tier_name) DO UPDATE SET min_percentile = EXCLUDED.min_percentile;

-- 2. Modify rewards_history for Strict Idempotency
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS occurrence_key TEXT;
-- Update existing rows to have a default occurrence_key so we can apply the constraint
UPDATE public.rewards_history SET occurrence_key = 'legacy' WHERE occurrence_key IS NULL;
ALTER TABLE public.rewards_history ALTER COLUMN occurrence_key SET NOT NULL;

-- Create unique idempotency constraint
ALTER TABLE public.rewards_history DROP CONSTRAINT IF EXISTS ux_rewards_history_idempotency;
ALTER TABLE public.rewards_history ADD CONSTRAINT ux_rewards_history_idempotency UNIQUE (user_id, source, source_id, occurrence_key);

-- 3. Modify user_progression
-- Drop the generic trigger from the old approach if it exists
DROP TRIGGER IF EXISTS trigger_enforce_progression_derivation ON public.user_progression;
DROP FUNCTION IF EXISTS public.enforce_progression_derivation();

-- Drop current_rank as it is now dynamic
ALTER TABLE public.user_progression DROP COLUMN IF EXISTS current_rank;

-- Lock down direct updates to user_progression from clients
DROP POLICY IF EXISTS "Users can update own progression." ON public.user_progression;
DROP POLICY IF EXISTS "Users can update non-XP progression fields." ON public.user_progression;

CREATE POLICY "Users can update non-XP progression fields." 
ON public.user_progression FOR UPDATE 
USING (auth.uid() = id)
WITH CHECK (
    auth.uid() = id
);

-- Enforce strict column security so authenticated users CANNOT update total_xp or current_level directly.
-- The grant_xp RPC is SECURITY DEFINER so it will bypass this restriction.
REVOKE UPDATE (total_xp, current_level) ON public.user_progression FROM authenticated, anon;

-- 4. Authoritative grant_xp RPC
CREATE OR REPLACE FUNCTION public.grant_xp(
  p_user_id UUID, 
  p_amount INT, 
  p_reward_type TEXT, 
  p_source TEXT, 
  p_source_id UUID,
  p_occurrence_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_progression public.user_progression%ROWTYPE;
  v_old_level INT;
  v_new_level INT;
  v_expected_xp INT;
BEGIN
  -- Validate user
  IF auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- ENFORCE STRICT SERVER-SIDE XP CALCULATION
  IF p_source = 'mission' OR p_source = 'personal_task' THEN
      SELECT xp_reward INTO v_expected_xp 
      FROM public.user_missions 
      WHERE id = p_source_id AND user_id = p_user_id;
      
      IF v_expected_xp IS NULL THEN
          RAISE EXCEPTION 'Mission not found or not owned by user';
      END IF;
  ELSIF p_source = 'achievement' THEN
      SELECT xp_reward INTO v_expected_xp 
      FROM public.achievements 
      WHERE id = p_source_id;
      
      IF v_expected_xp IS NULL THEN
          RAISE EXCEPTION 'Achievement not found';
      END IF;
  ELSIF p_source = 'streak' THEN
      v_expected_xp := 500; -- Fixed business rule
  ELSIF p_source = 'daily_completion' THEN
      v_expected_xp := 300; -- Fixed business rule
  ELSE
      RAISE EXCEPTION 'Unknown reward source: %', p_source;
  END IF;

  -- From this point on, we IGNORE p_amount completely and use v_expected_xp.
  -- This makes client spoofing impossible.

  -- 1. Enforce Idempotency via rewards_history
  -- The unique constraint will throw an error if we try to insert a duplicate.
  -- We catch the unique_violation to return gracefully.
  BEGIN
      INSERT INTO public.rewards_history (
        user_id, reward_type, source, source_id, occurrence_key, xp, coins, gems
      ) VALUES (
        p_user_id, p_reward_type, p_source, p_source_id, p_occurrence_key, v_expected_xp, 0, 0
      );
  EXCEPTION WHEN unique_violation THEN
      -- Already processed. Fetch current state and return it so client can sync gracefully without error.
      SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
      RETURN jsonb_build_object(
        'success', false,
        'reason', 'already_processed',
        'total_xp', v_progression.total_xp,
        'current_level', v_progression.current_level
      );
  END;

  -- 2. Lock progression row for atomic update
  SELECT * INTO v_progression 
  FROM public.user_progression 
  WHERE id = p_user_id 
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Progression state not found for user';
  END IF;

  v_old_level := v_progression.current_level;

  -- 3. Calculate new level directly from configuration table
  SELECT level INTO v_new_level 
  FROM public.progression_levels 
  WHERE required_total_xp <= (v_progression.total_xp + v_expected_xp)
  ORDER BY level DESC 
  LIMIT 1;

  IF v_new_level IS NULL THEN
      v_new_level := 1;
  END IF;

  -- 4. Update Progression (XP + Level) atomically
  UPDATE public.user_progression
  SET total_xp = total_xp + v_expected_xp,
      current_level = v_new_level
  WHERE id = p_user_id
  RETURNING * INTO v_progression;

  -- 5. Return canonical updated state
  RETURN jsonb_build_object(
    'success', true,
    'total_xp', v_progression.total_xp,
    'current_level', v_progression.current_level,
    'leveled_up', v_new_level > v_old_level
  );
END;
$$;


-- 5. Dynamic Global Ranking Projection
-- Function to retrieve a user's global rank and tier efficiently.
CREATE OR REPLACE FUNCTION public.get_user_global_rank(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_users INT;
    v_user_xp INT;
    v_rank INT;
    v_percentile NUMERIC;
    v_tier TEXT;
BEGIN
    -- Get user XP
    SELECT total_xp INTO v_user_xp FROM public.user_progression WHERE id = p_user_id;
    
    IF v_user_xp IS NULL THEN
        RETURN jsonb_build_object('rank', 0, 'tier', 'Unranked', 'percentile', 0);
    END IF;

    -- Count total users (for percentile) - In massive systems, this should be cached.
    SELECT count(*) INTO v_total_users FROM public.user_progression;

    -- Calculate Rank (Count users with strictly more XP, + 1)
    SELECT count(*) + 1 INTO v_rank FROM public.user_progression WHERE total_xp > v_user_xp;

    -- Calculate Percentile (e.g. if rank 1 of 100, percentile is 99.0)
    IF v_total_users <= 1 THEN
        v_percentile := 100.0;
    ELSE
        v_percentile := ((v_total_users - v_rank)::NUMERIC / v_total_users::NUMERIC) * 100.0;
    END IF;

    -- Resolve Tier
    SELECT tier_name INTO v_tier 
    FROM public.rank_tiers 
    WHERE min_percentile <= v_percentile 
    ORDER BY min_percentile DESC 
    LIMIT 1;

    RETURN jsonb_build_object(
        'rank', v_rank,
        'percentile', ROUND(v_percentile, 2),
        'tier', COALESCE(v_tier, 'Unranked')
    );
END;
$$;

-- 6. Safe Migration of Existing Data
-- Re-evaluate current_level for all existing users based on new progression_levels table.
UPDATE public.user_progression up
SET current_level = (
    SELECT level 
    FROM public.progression_levels pl 
    WHERE pl.required_total_xp <= up.total_xp 
    ORDER BY level DESC 
    LIMIT 1
);

-- 7. Add Index for Rank Scaling
CREATE INDEX IF NOT EXISTS idx_user_progression_total_xp 
ON public.user_progression (total_xp DESC);
