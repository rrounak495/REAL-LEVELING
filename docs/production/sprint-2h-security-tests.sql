-- docs/production/sprint-2h-security-tests.sql
-- Run these queries via the Supabase SQL editor or automated test suite

-- 1. Setup Mock User Context
-- Simulate an authenticated user
set local role authenticated;
set local request.jwt.claim.sub = '5b65ff70-137a-428f-b98a-211511c52b20'; -- Replace with real test UUID

-- 2. Test 1-5: Valid Ticket Creation
-- Run this block 5 times. It should succeed.
SELECT public.create_support_ticket(
    'Issue 1', 
    'bug', 
    'I found a bug', 
    'normal'
);

-- 3. Test 6: Rate Limit Rejection
-- Running it a 6th time should throw:
-- [P0001] ERROR: Rate limit exceeded: maximum 5 tickets per 24 hours.
SELECT public.create_support_ticket(
    'Issue 6', 
    'bug', 
    'I found another bug', 
    'normal'
);

-- 4. Test 7: Unauthorized Rejection
-- Clear auth context
set local role anon;
-- This should throw: [P0001] ERROR: Unauthorized
SELECT public.create_support_ticket(
    'Hacker Issue', 
    'bug', 
    'I am not logged in', 
    'normal'
);

-- 5. Test 8: Index Verification
-- Verify sequential scans are avoided
EXPLAIN SELECT * FROM public.user_inventory WHERE user_id = '5b65ff70-137a-428f-b98a-211511c52b20';
-- Should output "Index Scan using idx_user_inventory_user_id"

EXPLAIN SELECT * FROM public.user_achievements WHERE user_id = '5b65ff70-137a-428f-b98a-211511c52b20';
-- Should output "Index Scan using idx_user_achievements_user_id"
