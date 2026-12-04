-- Sprint 2F: Support System Indexes
-- Adds composite indexes to improve the performance of fetching tickets and messages.
-- User tickets are fetched ordered by updated_at (or created_at) descending.
-- Messages are fetched ordered by created_at ascending.

CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id_updated_at 
ON public.support_tickets(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_id_created_at 
ON public.support_messages(ticket_id, created_at ASC);
