-- Rollback Migration: 20261026050000_ai_coach_rate_limiting_rollback.sql
-- Purpose: Restore previous rate-limit state by dropping user_ai_rate_limits table and RPC

DROP FUNCTION IF EXISTS public.check_and_record_ai_rate_limit(INT, INT);
DROP TABLE IF EXISTS public.user_ai_rate_limits CASCADE;
