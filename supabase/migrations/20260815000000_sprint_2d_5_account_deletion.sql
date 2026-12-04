-- Sprint 2D.5: Account Deletion Retention Adjustments

-- =========================================================================
-- 1. SUPPORT TICKETS (RETAIN + ANONYMIZE)
-- =========================================================================

-- We must make user_id nullable before changing the FK
ALTER TABLE public.support_tickets ALTER COLUMN user_id DROP NOT NULL;

-- Drop the existing CASCADE constraint
ALTER TABLE public.support_tickets DROP CONSTRAINT IF EXISTS support_tickets_user_id_fkey;

-- Add the new SET NULL constraint
ALTER TABLE public.support_tickets 
  ADD CONSTRAINT support_tickets_user_id_fkey 
  FOREIGN KEY (user_id) 
  REFERENCES auth.users(id) 
  ON DELETE SET NULL;


-- =========================================================================
-- 2. SUPPORT MESSAGES (RETAIN + ANONYMIZE)
-- =========================================================================

-- We must make sender_id nullable before changing the FK
ALTER TABLE public.support_messages ALTER COLUMN sender_id DROP NOT NULL;

-- Drop the existing CASCADE constraint
ALTER TABLE public.support_messages DROP CONSTRAINT IF EXISTS support_messages_sender_id_fkey;

-- Add the new SET NULL constraint
ALTER TABLE public.support_messages 
  ADD CONSTRAINT support_messages_sender_id_fkey 
  FOREIGN KEY (sender_id) 
  REFERENCES auth.users(id) 
  ON DELETE SET NULL;

-- (The ticket_id FK remains CASCADE so if an admin manually deletes a ticket, messages are deleted)


-- =========================================================================
-- 3. LEGAL ACCEPTANCES (RETAIN)
-- =========================================================================

-- To retain legal_acceptances with the user_id intact when auth.users is deleted,
-- we CANNOT use ON DELETE SET NULL (because we would lose who accepted it), 
-- and we CANNOT keep the FK constraint without CASCADE (because deleting auth.users would throw an error).
-- Therefore, we must drop the strictly enforced FK constraint to allow auth.users to be deleted
-- while leaving the user_id UUID intact in this table as a historical record.

ALTER TABLE public.legal_acceptances DROP CONSTRAINT IF EXISTS legal_acceptances_user_id_fkey;

-- We maintain the UNIQUE constraint (user_id, legal_document_id) which is still perfectly valid.
