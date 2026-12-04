-- Setup: Create a test user
BEGIN;

DO $$
DECLARE
    v_user_id UUID := '11111111-1111-1111-1111-111111111111'::uuid;
    v_user_2 UUID := '22222222-2222-2222-2222-222222222222'::uuid;
    v_mission_id UUID := gen_random_uuid();
    v_res JSONB;
BEGIN
    -- 1. Create User
    -- Assuming auth triggers create public.users and user_progression
    INSERT INTO auth.users (id) VALUES (v_user_id), (v_user_2);
    
    -- Ensure progression exists
    INSERT INTO public.user_progression (id, total_xp, current_level, coins, gems) 
    VALUES (v_user_id, 0, 1, 0, 0), (v_user_2, 5000, 5, 0, 0)
    ON CONFLICT DO NOTHING;

    -- Create a test mission
    INSERT INTO public.user_missions (id, user_id, title, xp_reward, mission_type)
    VALUES (v_mission_id, v_user_id, 'Test Mission', 500, 'mission');

    -- Impersonate user 1
    PERFORM set_config('role', 'authenticated', true);
    PERFORM set_config('request.jwt.claim.sub', v_user_id::text, true);

    -- TEST 1: Malicious XP Spoofing
    -- Attempt to grant 9999999 XP. 
    -- The backend should ignore the 9999999 and grant exactly 500 (from the mission).
    v_res := public.grant_xp(v_user_id, 9999999, 'mission_claim', 'mission', v_mission_id, 'occurrence_1');
    
    IF (v_res->>'total_xp')::INT != 500 THEN
        RAISE EXCEPTION 'FAIL: XP Spoofing allowed or incorrect XP granted. Total XP: %', v_res->>'total_xp';
    END IF;

    -- TEST 2: Idempotency
    -- Call the exact same reward event again
    v_res := public.grant_xp(v_user_id, 500, 'mission_claim', 'mission', v_mission_id, 'occurrence_1');
    
    IF (v_res->>'reason') != 'already_processed' THEN
        RAISE EXCEPTION 'FAIL: Idempotency check failed. Second call was not already_processed. Res: %', v_res;
    END IF;
    IF (v_res->>'total_xp')::INT != 500 THEN
        RAISE EXCEPTION 'FAIL: Idempotency allowed duplicate XP. Total XP: %', v_res->>'total_xp';
    END IF;

    -- TEST 3: RLS / Direct Mutation
    BEGIN
        UPDATE public.user_progression SET total_xp = 9999999 WHERE id = v_user_id;
        IF (SELECT total_xp FROM public.user_progression WHERE id = v_user_id) = 9999999 THEN
            RAISE EXCEPTION 'FAIL: RLS failed to block direct total_xp update';
        END IF;
    EXCEPTION WHEN insufficient_privilege THEN
        -- PASS
    END;

    -- TEST 4: Rank
    -- User 1 has 500 XP, User 2 has 5000 XP.
    -- Total Users = 2.
    -- Rank for User 1 should be 2.
    -- Rank for User 2 should be 1.
    -- Percentile for User 1: (2 - 2)/2 * 100 = 0.0 -> Bronze
    -- Percentile for User 2: (2 - 1)/2 * 100 = 50.0 -> Bronze (since Silver is 75)
    v_res := public.get_user_global_rank(v_user_id);
    IF (v_res->>'rank')::INT != 2 THEN
        RAISE EXCEPTION 'FAIL: Incorrect rank for user 1. Expected 2, got %', v_res->>'rank';
    END IF;

    v_res := public.get_user_global_rank(v_user_2);
    IF (v_res->>'rank')::INT != 1 THEN
        RAISE EXCEPTION 'FAIL: Incorrect rank for user 2. Expected 1, got %', v_res->>'rank';
    END IF;

    RAISE NOTICE 'ALL SQL TESTS PASSED';
END $$;
ROLLBACK;
