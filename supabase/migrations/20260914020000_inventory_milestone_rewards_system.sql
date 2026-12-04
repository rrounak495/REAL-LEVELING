-- ==============================================================================
-- MIGRATION: 20260914020000_inventory_milestone_rewards_system.sql
-- PURPOSE: Full-stack Inventory Milestone Rewards System for REAL LEVELING
-- ==============================================================================

-- 1. SEED PROGRESSION LEVELS 11 THROUGH 25
INSERT INTO public.progression_levels (level, required_total_xp) VALUES
    (11, 19000),
    (12, 23500),
    (13, 28500),
    (14, 34000),
    (15, 40000),
    (16, 46500),
    (17, 53500),
    (18, 61000),
    (19, 69000),
    (20, 77500),
    (21, 86500),
    (22, 96000),
    (23, 106000),
    (24, 116500),
    (25, 127500)
ON CONFLICT (level) DO UPDATE
SET required_total_xp = EXCLUDED.required_total_xp;

-- 2. SEED THE 9 FITNESS REWARD POOL ITEMS IN inventory_items
INSERT INTO public.inventory_items (
    id, name, description, category, rarity, unlock_method, required_level, coin_price, gem_price
) VALUES
    ('71000000-0000-0000-0000-000000000001', 'Pro Steel Shaker', 'Vacuum-insulated stainless steel protein shaker with leak-proof lid.', 'GEAR', 'rare', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000002', 'Stealth Performance Hoodie', 'Breathable athletic tech-fleece hoodie built for high intensity and cold weather workouts.', 'APPAREL', 'epic', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000003', 'Apex Smartwatch Tracker', 'High-precision biometric smartwatch tracking heart rate, sleep recovery and zone cardio.', 'ACCESSORY', 'legendary', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000004', 'All-Weather Training Duffle', 'Water-resistant gym duffle with ventilated shoe compartment and waterproof zippers.', 'BAGS', 'rare', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000005', 'High-Density Training Mat', 'Anti-slip extra-thick eco mat for floor exercises, core conditioning, and mobility recovery.', 'FITNESS', 'rare', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000006', 'Wireless Sport Headphones', 'Sweatproof over-ear acoustic headphones with active noise cancellation and 40h battery.', 'TECH', 'epic', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000007', 'Elite Gym Club Pass', 'VIP guest pass unlocking premium training facility access and recovery sauna lounges.', 'REWARDS', 'legendary', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000008', 'Level 20 Master Trophy', 'Prestigious metallic pedestal trophy commemorating completion of the Level 20 milestone.', 'COLLECTIBLES', 'legendary', 'MilestoneReward', 20, 0, 0),
    ('71000000-0000-0000-0000-000000000009', 'Mystery Elite Fitness Box', 'Surprise bundled package of pro fitness gear, mobility straps, and premium apparel.', 'AND MORE', 'epic', 'MilestoneReward', 20, 0, 0)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    category = EXCLUDED.category,
    rarity = EXCLUDED.rarity,
    unlock_method = EXCLUDED.unlock_method,
    required_level = EXCLUDED.required_level;

-- 3. CREATE user_milestone_rewards TABLE
CREATE TABLE IF NOT EXISTS public.user_milestone_rewards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    milestone_level INT NOT NULL,
    item_id UUID NOT NULL REFERENCES public.inventory_items(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'claimed')),
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    claimed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_user_milestone UNIQUE (user_id, milestone_level)
);

CREATE INDEX IF NOT EXISTS idx_user_milestone_rewards_user ON public.user_milestone_rewards(user_id);

ALTER TABLE public.user_milestone_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own milestone rewards" ON public.user_milestone_rewards;
CREATE POLICY "Users can view their own milestone rewards"
    ON public.user_milestone_rewards
    FOR SELECT
    USING (auth.uid() = user_id);

-- 4. AUTHORITATIVE evaluate_level_milestones FUNCTION
CREATE OR REPLACE FUNCTION public.evaluate_level_milestones(p_user_id UUID)
RETURNS TABLE (
    milestone_level INT,
    item_id UUID,
    status TEXT,
    item_name TEXT,
    item_category TEXT,
    item_description TEXT,
    unlocked_at TIMESTAMPTZ,
    claimed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_user_level INT;
    v_already_granted BOOLEAN;
    v_chosen_item RECORD;
BEGIN
    IF auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- Get authoritative user level from user_progression
    SELECT COALESCE(current_level, 1) INTO v_user_level
    FROM public.user_progression
    WHERE id = p_user_id;

    -- Check Level 20 Milestone
    IF v_user_level >= 20 THEN
        SELECT EXISTS (
            SELECT 1 FROM public.user_milestone_rewards
            WHERE user_id = p_user_id AND milestone_level = 20
        ) INTO v_already_granted;

        IF NOT v_already_granted THEN
            -- Safely select ONE random item from the Level 20 reward pool
            SELECT ii.id, ii.name, ii.category, ii.description INTO v_chosen_item
            FROM public.inventory_items ii
            WHERE ii.required_level = 20
            ORDER BY random()
            LIMIT 1;

            IF v_chosen_item.id IS NOT NULL THEN
                BEGIN
                    INSERT INTO public.user_milestone_rewards (
                        user_id, milestone_level, item_id, status, unlocked_at
                    ) VALUES (
                        p_user_id, 20, v_chosen_item.id, 'available', now()
                    );
                EXCEPTION WHEN unique_violation THEN
                    -- Concurrent duplicate grant handled safely
                    NULL;
                END;
            END IF;
        END IF;
    END IF;

    -- Return the user's milestone rewards joined with item details
    RETURN QUERY
    SELECT 
        umr.milestone_level,
        umr.item_id,
        umr.status,
        ii.name,
        ii.category,
        ii.description,
        umr.unlocked_at,
        umr.claimed_at
    FROM public.user_milestone_rewards umr
    JOIN public.inventory_items ii ON ii.id = umr.item_id
    WHERE umr.user_id = p_user_id
    ORDER BY umr.milestone_level ASC;
END;
$$;

-- 5. AUTHORITATIVE claim_milestone_reward RPC
CREATE OR REPLACE FUNCTION public.claim_milestone_reward(p_milestone_level INT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_user_id UUID;
    v_milestone RECORD;
    v_item RECORD;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    -- Lock the milestone reward row FOR UPDATE to prevent race conditions
    SELECT * INTO v_milestone
    FROM public.user_milestone_rewards
    WHERE user_id = v_user_id AND milestone_level = p_milestone_level
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No milestone reward available to claim for level %', p_milestone_level;
    END IF;

    IF v_milestone.status = 'claimed' THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Reward already claimed',
            'already_claimed', true,
            'item_id', v_milestone.item_id
        );
    END IF;

    -- Fetch item info
    SELECT * INTO v_item
    FROM public.inventory_items
    WHERE id = v_milestone.item_id;

    -- Update milestone status
    UPDATE public.user_milestone_rewards
    SET status = 'claimed',
        claimed_at = now()
    WHERE id = v_milestone.id;

    -- Insert into user_inventory
    INSERT INTO public.user_inventory (user_id, item_id, acquired_at)
    VALUES (v_user_id, v_milestone.item_id, now())
    ON CONFLICT DO NOTHING;

    -- Log into rewards_history for audit trail
    INSERT INTO public.rewards_history (
        user_id,
        reward_type,
        source,
        source_id,
        description,
        occurrence_key,
        created_at
    ) VALUES (
        v_user_id,
        'item',
        'milestone_reward',
        v_milestone.item_id,
        'Claimed Level ' || p_milestone_level || ' Reward: ' || COALESCE(v_item.name, 'Exclusive Item'),
        'milestone_reward_' || p_milestone_level || '_' || v_user_id,
        now()
    ) ON CONFLICT (user_id, occurrence_key) DO NOTHING;

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Reward claimed successfully',
        'item_id', v_milestone.item_id,
        'item_name', v_item.name,
        'item_category', v_item.category,
        'claimed_at', now()
    );
END;
$$;

-- 6. CONNECT INTO grant_xp FOR ATOMIC MILESTONE EVALUATION
CREATE OR REPLACE FUNCTION public.grant_xp(
    p_user_id UUID,
    p_amount INT,
    p_reward_type TEXT DEFAULT 'xp',
    p_source TEXT DEFAULT 'system',
    p_source_id UUID DEFAULT NULL,
    p_occurrence_key TEXT DEFAULT NULL,
    p_description TEXT DEFAULT NULL,
    p_coins INT DEFAULT 0,
    p_gems INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_expected_xp INT := p_amount;
    v_coins INT := p_coins;
    v_gems INT := p_gems;
    v_desc TEXT := p_description;
    v_mission RECORD;
    v_achievement RECORD;
    v_progression RECORD;
    v_old_level INT;
    v_new_level INT;
    v_leveled_up BOOLEAN := false;
BEGIN
    -- Authorization check
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized: Caller cannot grant XP to another user';
    END IF;

    -- Source validation & authoritative reward calculation
    IF p_source IN ('mission', 'personal_task') THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_mission FROM public.user_missions WHERE id = p_source_id AND user_id = p_user_id;
            IF FOUND THEN
                v_expected_xp := COALESCE(v_mission.xp_reward, 50);
                v_coins := COALESCE(v_mission.coin_reward, 10);
                v_desc := COALESCE(v_mission.title, 'Task Completed');
            END IF;
        END IF;
    ELSIF p_source = 'achievement' THEN
        IF p_source_id IS NOT NULL THEN
            SELECT * INTO v_achievement FROM public.achievements WHERE id = p_source_id;
            IF FOUND THEN
                v_expected_xp := COALESCE(v_achievement.xp_reward, 0);
                v_coins := COALESCE(v_achievement.coin_reward, 0);
                v_gems := COALESCE(v_achievement.gem_reward, 0);
                v_desc := COALESCE(v_achievement.name, 'Achievement Unlocked');
            END IF;
        END IF;
    ELSIF p_source = 'streak' THEN
        v_expected_xp := 500;
        v_coins := 100;
        v_desc := COALESCE(p_description, 'Streak Milestone Reached');
    ELSIF p_source = 'daily_completion' THEN
        v_expected_xp := 300;
        v_coins := 50;
        v_gems := 10;
        v_desc := COALESCE(p_description, 'All Daily Tasks Completed');
    END IF;

    v_expected_xp := COALESCE(v_expected_xp, 0);
    v_coins := COALESCE(v_coins, 0);
    v_gems := COALESCE(v_gems, 0);
    v_desc := COALESCE(v_desc, 'XP Awarded');

    -- Idempotency check via rewards_history
    IF p_occurrence_key IS NOT NULL THEN
        IF EXISTS (SELECT 1 FROM public.rewards_history WHERE user_id = p_user_id AND occurrence_key = p_occurrence_key) THEN
            SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;
            RETURN jsonb_build_object(
                'success', true,
                'already_processed', true,
                'xp_granted', 0,
                'coins_granted', 0,
                'gems_granted', 0,
                'current_level', COALESCE(v_progression.current_level, 1),
                'new_total_xp', COALESCE(v_progression.total_xp, 0),
                'new_coins', COALESCE(v_progression.coins, 0),
                'new_gems', COALESCE(v_progression.gems, 0)
            );
        END IF;

        INSERT INTO public.rewards_history (
            user_id, reward_type, source, source_id, xp, coins, gems, occurrence_key, description, created_at
        ) VALUES (
            p_user_id, p_reward_type, p_source, p_source_id, v_expected_xp, v_coins, v_gems, p_occurrence_key, v_desc, now()
        );
    ELSE
        INSERT INTO public.rewards_history (
            user_id, reward_type, source, source_id, xp, coins, gems, description, created_at
        ) VALUES (
            p_user_id, p_reward_type, p_source, p_source_id, v_expected_xp, v_coins, v_gems, v_desc, now()
        );
    END IF;

    -- Ensure user_progression row exists and lock for update
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems)
    VALUES (p_user_id, v_expected_xp, 1, v_coins, v_gems)
    ON CONFLICT (id) DO UPDATE
    SET total_xp = public.user_progression.total_xp + v_expected_xp,
        coins = public.user_progression.coins + v_coins,
        gems = public.user_progression.gems + v_gems,
        updated_at = now()
    RETURNING * INTO v_progression;

    -- Ensure user_stats row exists and update cumulative counters
    INSERT INTO public.user_stats (user_id, total_xp_earned, total_coins_earned, total_gems_earned)
    VALUES (p_user_id, v_expected_xp, v_coins, v_gems)
    ON CONFLICT (user_id) DO UPDATE
    SET total_xp_earned = COALESCE(public.user_stats.total_xp_earned, 0) + v_expected_xp,
        total_coins_earned = COALESCE(public.user_stats.total_coins_earned, 0) + v_coins,
        total_gems_earned = COALESCE(public.user_stats.total_gems_earned, 0) + v_gems,
        updated_at = now();

    -- Deterministic Level Calculation from progression_levels
    v_old_level := COALESCE(v_progression.current_level, 1);
    SELECT COALESCE(level, 1) INTO v_new_level
    FROM public.progression_levels
    WHERE required_total_xp <= v_progression.total_xp
    ORDER BY level DESC
    LIMIT 1;

    v_new_level := COALESCE(v_new_level, 1);

    IF v_new_level > v_old_level THEN
        UPDATE public.user_progression SET current_level = v_new_level WHERE id = p_user_id;
        v_leveled_up := true;
    END IF;

    -- Automatic Milestone Reward Evaluation on reaching Level 20+
    IF v_new_level >= 20 THEN
        PERFORM public.evaluate_level_milestones(p_user_id);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'xp_granted', v_expected_xp,
        'coins_granted', v_coins,
        'gems_granted', v_gems,
        'old_level', v_old_level,
        'current_level', v_new_level,
        'leveled_up', v_leveled_up,
        'new_total_xp', v_progression.total_xp,
        'new_coins', v_progression.coins,
        'new_gems', v_progression.gems
    );
END;
$$;
