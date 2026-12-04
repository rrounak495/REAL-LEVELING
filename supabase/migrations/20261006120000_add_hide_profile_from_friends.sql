-- Migration: 20261006120000_add_hide_profile_from_friends.sql
-- Add hide_profile_from_friends privacy setting to public.profiles

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS hide_profile_from_friends BOOLEAN NOT NULL DEFAULT false;

-- Add index on hide_profile_from_friends for efficient friend visibility filtering
CREATE INDEX IF NOT EXISTS idx_profiles_hide_profile_from_friends
ON public.profiles(hide_profile_from_friends)
WHERE hide_profile_from_friends = true;
