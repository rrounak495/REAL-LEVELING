-- Rollback Migration: 20261023190000_user_daily_activity_pedometer_system_rollback.sql

DROP FUNCTION IF EXISTS public.sync_daily_activity(UUID, DATE, INTEGER, NUMERIC, INTEGER, INTEGER);
DROP TABLE IF EXISTS public.user_daily_activity CASCADE;
