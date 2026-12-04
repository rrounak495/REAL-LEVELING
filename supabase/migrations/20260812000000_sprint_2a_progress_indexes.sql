-- Migration: 20260812000000_sprint_2a_progress_indexes
-- Purpose: Adds composite index for efficient cursor-based / offset-based pagination of rewards_history
-- Requirement: Sprint 2A "Your Progress"

CREATE INDEX IF NOT EXISTS idx_rewards_history_user_time ON public.rewards_history(user_id, created_at DESC);
