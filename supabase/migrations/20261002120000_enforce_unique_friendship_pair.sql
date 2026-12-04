-- Migration: 20261002120000_enforce_unique_friendship_pair.sql
-- Enforce single relationship record between any two users (unordered pair)

CREATE UNIQUE INDEX IF NOT EXISTS unique_friendship_pair_idx 
ON public.friendships (LEAST(user_id, friend_id), GREATEST(user_id, friend_id));
