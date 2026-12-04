-- Migration: 20261026040000_revoke_anon_journey_grants.sql
-- Security Finding: SEC-06 (user_journeys Excessive anon Grants)
-- Purpose: Enforce Principle of Least Privilege by revoking all table-level permissions from anon role
--          on user_journeys and user_journey_days.

REVOKE ALL ON TABLE public.user_journeys FROM anon, public;
REVOKE ALL ON TABLE public.user_journey_days FROM anon, public;

-- Ensure authenticated and service_role retain necessary operational privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_journeys TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_journey_days TO authenticated, service_role;
