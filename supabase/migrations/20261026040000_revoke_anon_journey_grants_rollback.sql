-- Rollback Migration: 20261026040000_revoke_anon_journey_grants_rollback.sql
-- Purpose: Restore previous table grants on user_journeys and user_journey_days

GRANT ALL ON TABLE public.user_journeys TO authenticated, service_role, anon;
GRANT ALL ON TABLE public.user_journey_days TO authenticated, service_role, anon;
