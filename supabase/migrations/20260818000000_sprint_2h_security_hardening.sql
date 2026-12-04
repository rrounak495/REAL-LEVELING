-- Sprint 2H: Security Hardening (P1 Support Abuse & P2 Indexes)

-- =========================================================================
-- 1. P2: MISSING FOREIGN KEY INDEXES
-- =========================================================================
-- user_inventory and user_achievements tables need B-Tree indexes on user_id 
-- to prevent sequential scans when fetching a user's items/achievements.
CREATE INDEX IF NOT EXISTS idx_user_inventory_user_id ON public.user_inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_user_achievements_user_id ON public.user_achievements(user_id);

-- =========================================================================
-- 2. P1: SUPPORT TICKET ABUSE PROTECTION (Rate Limiting)
-- =========================================================================

-- Step A: Revoke direct client INSERT access to support_tickets
-- This forces clients to use the authoritative RPC.
DROP POLICY IF EXISTS "Users can create their own support tickets." ON public.support_tickets;

-- Step B: Create Authoritative RPC for creating support tickets
-- Enforces a rolling 24-hour limit of 5 new tickets per user.
CREATE OR REPLACE FUNCTION public.create_support_ticket(
    p_subject TEXT, 
    p_category TEXT, 
    p_message TEXT, 
    p_priority TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_ticket_count INT;
    v_ticket_id UUID;
BEGIN
    -- 1. Establish Secure Identity
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    -- 2. Input Validation (Basic)
    IF trim(p_subject) = '' OR trim(p_message) = '' THEN
        RAISE EXCEPTION 'Subject and message cannot be empty';
    END IF;
    
    -- Ensure priority is valid or force a safe default
    IF p_priority NOT IN ('low', 'normal', 'high') THEN
        p_priority := 'normal';
    END IF;

    -- 3. Concurrency Protection (Atomic Lock)
    -- Acquire a transaction-level advisory lock unique to the user.
    -- This guarantees that concurrent requests from the same user serialize here
    -- and evaluate the count accurately.
    PERFORM pg_advisory_xact_lock(hashtext('support_limit_' || v_user_id::text));

    -- 4. Evaluate Rate Limit
    SELECT count(*) INTO v_ticket_count 
    FROM public.support_tickets 
    WHERE user_id = v_user_id AND created_at > (NOW() - INTERVAL '24 hours');

    IF v_ticket_count >= 5 THEN
        -- Safely abort transaction with a human-readable error.
        -- Frontend will catch this and display nicely.
        RAISE EXCEPTION 'Rate limit exceeded: maximum 5 tickets per 24 hours.';
    END IF;

    -- 5. Atomic Insertion
    -- Force 'status' to 'open', regardless of what client tries to send.
    INSERT INTO public.support_tickets (
        user_id, subject, category, status, priority
    ) VALUES (
        v_user_id, p_subject, p_category, 'open', p_priority
    ) RETURNING id INTO v_ticket_id;

    -- Insert the initial message natively
    INSERT INTO public.support_messages (
        ticket_id, sender_id, message
    ) VALUES (
        v_ticket_id, v_user_id, p_message
    );

    RETURN jsonb_build_object(
        'success', true,
        'ticket_id', v_ticket_id
    );
END;
$$;
