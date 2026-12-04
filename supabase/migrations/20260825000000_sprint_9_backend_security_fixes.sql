-- 20260825000000_sprint_9_backend_security_fixes.sql

-- ==============================================================================
-- 1. FIX: grant_xp Fatal Runtime Error & Progression Calculation
-- ==============================================================================
DROP FUNCTION IF EXISTS public.grant_xp;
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
  v_expected_xp INT := 0;
  v_expected_coins INT := 0;
  v_expected_gems INT := 0;
  v_mission public.user_missions%ROWTYPE;
  v_streak INT;
  v_score INT;
BEGIN
  IF auth.uid() != p_user_id THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  -- ENFORCE STRICT SERVER-SIDE CALCULATION
  IF p_source = 'mission' OR p_source = 'personal_task' THEN
      SELECT * INTO v_mission
      FROM public.user_missions 
      WHERE id = p_source_id AND user_id = p_user_id;
      
      IF NOT FOUND THEN RAISE EXCEPTION 'Mission not found'; END IF;
      IF NOT v_mission.is_completed THEN RAISE EXCEPTION 'Mission must be completed to claim XP'; END IF;

      v_expected_xp := v_mission.xp_reward;
      v_expected_coins := v_mission.coin_reward;
  ELSIF p_source = 'achievement' THEN
      -- FIXED: Also read gem_reward from achievements
      SELECT xp_reward, coin_reward, COALESCE(gem_reward, 0) INTO v_expected_xp, v_expected_coins, v_expected_gems
      FROM public.achievements 
      WHERE id = p_source_id;
      
      IF v_expected_xp IS NULL THEN RAISE EXCEPTION 'Achievement not found'; END IF;
  ELSIF p_source = 'streak' THEN
      SELECT current_streak INTO v_streak FROM public.user_stats WHERE user_id = p_user_id;
      IF v_streak IS NULL OR v_streak < 7 OR v_streak % 7 != 0 THEN
          RAISE EXCEPTION 'Unauthorized: Invalid streak milestone';
      END IF;
      
      p_occurrence_key := 'streak_' || v_streak;
      v_expected_xp := 500; 
      v_expected_coins := 100;
  ELSIF p_source = 'daily_completion' THEN
      SELECT daily_progress_score INTO v_score FROM public.system_user_state WHERE user_id = p_user_id;
      IF v_score IS NULL OR v_score < 100 THEN
          RAISE EXCEPTION 'Unauthorized: Daily progress not complete';
      END IF;
      p_occurrence_key := 'perfect_day_' || (NOW() AT TIME ZONE 'UTC')::DATE::TEXT;
      v_expected_xp := 300; 
      v_expected_coins := 50;
      v_expected_gems := 10;
  ELSE
      RAISE EXCEPTION 'Unknown reward source: %', p_source;
  END IF;

  -- 1. Enforce Idempotency via rewards_history
  BEGIN
      INSERT INTO public.rewards_history (
        user_id, reward_type, source, source_id, occurrence_key, xp, coins, gems
      ) VALUES (
        p_user_id, p_reward_type, p_source, p_source_id, p_occurrence_key, v_expected_xp, v_expected_coins, v_expected_gems
      );
  EXCEPTION WHEN unique_violation THEN
      SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
      RETURN jsonb_build_object(
        'success', true, 
        'reason', 'already_processed', 
        'total_xp', v_progression.total_xp, 
        'current_level', v_progression.current_level
      );
  END;

  -- 2. Update Progression (XP)
  -- FIXED: use id = p_user_id since PK is id on user_progression
  SELECT * INTO v_progression 
  FROM public.user_progression 
  WHERE id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
      RAISE EXCEPTION 'User progression not found';
  END IF;

  v_old_level := v_progression.current_level;
  v_progression.total_xp := v_progression.total_xp + v_expected_xp;
  
  -- Use progression_levels to find level based on total_xp
  SELECT level INTO v_new_level
  FROM public.progression_levels
  WHERE xp_required <= v_progression.total_xp
  ORDER BY level DESC
  LIMIT 1;

  IF v_new_level IS NULL THEN v_new_level := GREATEST(1, v_old_level); END IF;

  v_progression.current_level := GREATEST(v_new_level, v_old_level);

  -- 3. Update Economy (Coins / Gems) 
  -- FIXED: update coins and gems on user_progression, not user_inventory
  UPDATE public.user_progression
  SET total_xp = v_progression.total_xp,
      current_level = v_progression.current_level,
      coins = coins + v_expected_coins,
      gems = gems + v_expected_gems,
      updated_at = now()
  WHERE id = p_user_id;

  -- 4. Sync XP/Coins earned into stats for achievements
  UPDATE public.user_stats
  SET total_xp_earned = total_xp_earned + v_expected_xp,
      total_coins_earned = total_coins_earned + v_expected_coins
  WHERE user_id = p_user_id;

  RETURN jsonb_build_object(
      'success', true,
      'total_xp', v_progression.total_xp,
      'current_level', v_progression.current_level,
      'leveled_up', v_new_level > v_old_level
  );
END;
$$;


-- ==============================================================================
-- 2. FIX: submit_boss_contribution Client Spoofing & Auth Vulnerability
-- ==============================================================================
DROP FUNCTION IF EXISTS public.submit_boss_contribution;
CREATE OR REPLACE FUNCTION public.submit_boss_contribution(
  p_boss_id UUID,
  p_user_id UUID,
  p_objective_id UUID,
  p_amount DECIMAL,
  p_idempotency_key TEXT
) RETURNS jsonb 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_hp BIGINT;
  v_boss_status TEXT;
  v_actual_damage BIGINT;
  v_new_hp BIGINT;
  v_participant_id UUID;
  v_objective public.boss_objectives%ROWTYPE;
BEGIN
  -- 1. Security Check
  IF auth.uid() != p_user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized');
  END IF;

  -- 2. Check idempotency (handled by unique constraint, but we catch it early)
  IF EXISTS (SELECT 1 FROM public.boss_contributions WHERE idempotency_key = p_idempotency_key) THEN
    -- In idempotency reconciliation, just return success
    RETURN jsonb_build_object('success', true, 'message', 'Duplicate contribution ignored');
  END IF;

  -- 3. Verify objective and calculate damage server-side
  SELECT * INTO v_objective FROM public.boss_objectives WHERE id = p_objective_id AND boss_id = p_boss_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Objective not found');
  END IF;

  v_actual_damage := CEIL(p_amount * v_objective.base_damage)::BIGINT;

  -- 4. Lock boss row for update
  SELECT current_hp, status INTO v_current_hp, v_boss_status 
  FROM public.bosses 
  WHERE id = p_boss_id 
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Boss not found');
  END IF;

  IF v_boss_status IN ('defeated', 'expired') OR v_current_hp <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Boss already defeated or expired');
  END IF;

  -- 5. Calculate actual damage (don't overkill below 0)
  v_actual_damage := LEAST(v_actual_damage, v_current_hp);
  v_new_hp := v_current_hp - v_actual_damage;

  -- 6. Update boss
  UPDATE public.bosses 
  SET current_hp = v_new_hp,
      status = CASE WHEN v_new_hp <= 0 THEN 'defeated' ELSE status END,
      updated_at = NOW()
  WHERE id = p_boss_id;

  -- 7. Upsert participant
  INSERT INTO public.boss_participants (boss_id, user_id, total_damage, last_contribution_at)
  VALUES (p_boss_id, p_user_id, v_actual_damage, NOW())
  ON CONFLICT (boss_id, user_id) 
  DO UPDATE SET 
    total_damage = public.boss_participants.total_damage + v_actual_damage,
    last_contribution_at = NOW()
  RETURNING id INTO v_participant_id;

  -- 8. Record contribution
  INSERT INTO public.boss_contributions (
    boss_id, participant_id, objective_id, activity_type, amount, damage_dealt, status, idempotency_key
  ) VALUES (
    p_boss_id, v_participant_id, p_objective_id, v_objective.activity_type, p_amount, v_actual_damage, 'valid', p_idempotency_key
  );

  RETURN jsonb_build_object(
    'success', true,
    'damage_dealt', v_actual_damage,
    'new_hp', v_new_hp,
    'status', CASE WHEN v_new_hp <= 0 THEN 'defeated' ELSE v_boss_status END
  );
END;
$$;


-- ==============================================================================
-- 3. FIX: grant_inventory_item Security & Admin Lock
-- ==============================================================================
-- Revoke PUBLIC execution
REVOKE ALL ON FUNCTION public.grant_inventory_item(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.grant_inventory_item(UUID, UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.grant_inventory_item(UUID, UUID) TO service_role;


-- ==============================================================================
-- 4. FIX: RLS Personal Mission Update
-- ==============================================================================
DROP POLICY IF EXISTS "Users can update personal missions" ON public.user_missions;
CREATE POLICY "Users can update personal missions" ON public.user_missions
  FOR UPDATE TO authenticated 
  USING (auth.uid() = user_id AND mission_type = 'personal')
  WITH CHECK (auth.uid() = user_id AND mission_type = 'personal');


-- ==============================================================================
-- 5. FIX: Social Friendships Vulnerability
-- ==============================================================================
DROP POLICY IF EXISTS "Users can update friendships" ON public.friendships;
CREATE POLICY "Users can update friendships" ON public.friendships
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id OR auth.uid() = friend_id)
  WITH CHECK (
    -- Only the recipient (friend_id) can transition a request to accepted.
    (auth.uid() = friend_id) OR
    -- The sender (user_id) can ONLY cancel/delete, which doesn't involve UPDATE (handled by DELETE policy),
    -- or maybe they can update a custom note, but not accept it.
    (auth.uid() = user_id AND status != 'accepted')
  );


-- ==============================================================================
-- 6. FIX: Auth Trigger for User Provisioning
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Insert into profiles
  INSERT INTO public.profiles (id, username, display_name, avatar_url)
  VALUES (
    new.id, 
    'Hunter' || substr(new.id::text, 1, 6), 
    COALESCE(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name', ''), 
    COALESCE(new.raw_user_meta_data->>'avatar_url', '')
  ) ON CONFLICT (id) DO NOTHING;

  -- Insert into user_progression
  INSERT INTO public.user_progression (id) VALUES (new.id) ON CONFLICT (id) DO NOTHING;
  
  -- Insert into user_settings
  INSERT INTO public.user_settings (id) VALUES (new.id) ON CONFLICT (id) DO NOTHING;

  -- Insert into user_stats
  INSERT INTO public.user_stats (user_id) VALUES (new.id) ON CONFLICT (user_id) DO NOTHING;

  -- Insert into avatar_configs
  INSERT INTO public.avatar_configs (id, base_model) VALUES (new.id, 'default_male') ON CONFLICT (id) DO NOTHING;

  -- Insert into system_user_state
  INSERT INTO public.system_user_state (user_id) VALUES (new.id) ON CONFLICT (user_id) DO NOTHING;

  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();


-- ==============================================================================
-- 7. FIX: Global Leaderboard Authoritative View
-- ==============================================================================
CREATE OR REPLACE VIEW public.global_leaderboard AS
SELECT 
  p.id as user_id,
  pr.username,
  pr.avatar_url,
  p.total_xp,
  p.current_level,
  p.updated_at,
  -- Calculate rank percentile roughly using DENSE_RANK
  DENSE_RANK() OVER (ORDER BY p.total_xp DESC) as position
FROM public.user_progression p
JOIN public.profiles pr ON p.id = pr.id
ORDER BY p.total_xp DESC;

GRANT SELECT ON public.global_leaderboard TO authenticated;
GRANT SELECT ON public.global_leaderboard TO anon;
