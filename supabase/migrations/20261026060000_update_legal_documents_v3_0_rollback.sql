-- Rollback Migration: 20261026060000_update_legal_documents_v3_0_rollback.sql
-- Description: Revert Privacy Policy to Version 2.1 and Terms & Conditions to Version 1.3

-- 1. Deactivate Version 3.0 Privacy Policy and Version 2.0 Terms
UPDATE public.legal_documents
SET is_active = false
WHERE version IN ('3.0', '2.0');

-- 2. Reactivate Version 2.1 Privacy Policy
UPDATE public.legal_documents
SET is_active = true
WHERE document_type = 'privacy_policy' AND version = '2.1';

-- 3. Reactivate Version 1.3 Terms & Conditions
UPDATE public.legal_documents
SET is_active = true
WHERE document_type = 'terms_of_service' AND version = '1.3';

-- 4. Delete the v3.0 and v2.0 entries
DELETE FROM public.legal_documents
WHERE version IN ('3.0', '2.0');
