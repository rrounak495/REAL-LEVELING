-- Migration: 20260908000000_fix_friendships_rls.sql
-- Fix friendships RLS logic flaw (P0)

-- 1. Drop conflicting / overly-permissive UPDATE policy
DROP POLICY IF EXISTS "Users can update their received requests" ON public.friendships;
DROP POLICY IF EXISTS "Users can update friendships" ON public.friendships;

-- 2. Recreate single strict UPDATE policy
CREATE POLICY "Users can update friendships"
ON public.friendships
FOR UPDATE
TO authenticated
USING (
  (auth.uid() = user_id) OR (auth.uid() = friend_id)
)
WITH CHECK (
  -- Recipient (friend_id) can accept or block a friend request
  ((auth.uid() = friend_id) AND (status IN ('accepted', 'blocked')))
  OR
  -- Requester (user_id) can block or cancel/revert, but CANNOT unilaterally accept
  ((auth.uid() = user_id) AND (status = 'blocked'))
);
