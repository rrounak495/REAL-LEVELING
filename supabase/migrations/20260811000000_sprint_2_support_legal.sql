-- Sprint 2: Support and Legal Infrastructure
-- Only the genuinely missing tables are created. No dummy content is seeded.

-- =========================================================================
-- 1. SUPPORT INFRASTRUCTURE
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.support_tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    category TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', -- open, pending, closed
    priority TEXT NOT NULL DEFAULT 'normal', -- low, normal, high, urgent
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.support_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id UUID NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON public.support_tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_id ON public.support_messages(ticket_id);

-- RLS: Support Tickets
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create their own support tickets."
ON public.support_tickets FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own support tickets."
ON public.support_tickets FOR SELECT
USING (auth.uid() = user_id);

-- Note: Updates to tickets (like closing) or Admin views will be handled by Edge Functions or Service Role.

-- RLS: Support Messages
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create messages on their own tickets."
ON public.support_messages FOR INSERT
WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (SELECT 1 FROM public.support_tickets WHERE id = ticket_id AND user_id = auth.uid())
);

CREATE POLICY "Users can view messages on their own tickets."
ON public.support_messages FOR SELECT
USING (
    EXISTS (SELECT 1 FROM public.support_tickets WHERE id = ticket_id AND user_id = auth.uid())
);

-- =========================================================================
-- 2. LEGAL DOCUMENTS INFRASTRUCTURE
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.legal_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_type TEXT NOT NULL, -- e.g., 'privacy_policy', 'terms_of_service'
    version TEXT NOT NULL, -- e.g., '1.0.0'
    title TEXT NOT NULL,
    content TEXT, -- Or a URI reference if hosted externally
    effective_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_active BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(document_type, version)
);

CREATE TABLE IF NOT EXISTS public.legal_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    legal_document_id UUID NOT NULL REFERENCES public.legal_documents(id) ON DELETE CASCADE,
    document_version TEXT NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id, legal_document_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_legal_acceptances_user_id ON public.legal_acceptances(user_id);

-- RLS: Legal Documents
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;

-- Anyone can read active legal documents
CREATE POLICY "Anyone can view active legal documents."
ON public.legal_documents FOR SELECT
USING (is_active = true);

-- Only service role / admin can insert or update legal documents. No policy created for public mutation.

-- RLS: Legal Acceptances
ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can record their own legal acceptances."
ON public.legal_acceptances FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own legal acceptances."
ON public.legal_acceptances FOR SELECT
USING (auth.uid() = user_id);

-- =========================================================================
-- 3. FAQ INFRASTRUCTURE
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.faqs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- RLS: FAQs
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view published FAQs."
ON public.faqs FOR SELECT
USING (is_published = true);

-- Note: No dummy FAQ or Legal data is seeded to maintain pristine production state.
