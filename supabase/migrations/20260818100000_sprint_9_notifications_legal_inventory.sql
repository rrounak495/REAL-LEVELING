-- Sprint 9/10: Notifications, Push Tokens, and Legal Seed

-- 1. Push Tokens Architecture
CREATE TABLE IF NOT EXISTS public.push_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    token TEXT NOT NULL,
    platform TEXT,
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, token)
);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own push tokens" ON public.push_tokens FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own push tokens" ON public.push_tokens FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own push tokens" ON public.push_tokens FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own push tokens" ON public.push_tokens FOR DELETE USING (auth.uid() = user_id);

-- 2. Extend Notification Types
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'achievement';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'level_up';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'mission_complete';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'reward';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'boss_event';
ALTER TYPE notification_type ADD VALUE IF NOT EXISTS 'system';

-- 3. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.push_tokens(user_id);

-- 4. Seed Legal Documents (Privacy Policy)
-- Since no dynamic creation currently exists from an admin dashboard, we seed the initial document
INSERT INTO public.legal_documents (document_type, version, title, content, effective_at, is_active)
VALUES (
    'privacy_policy',
    '1.0',
    'Privacy Policy',
    'Welcome to REAL LEVELING. We are committed to protecting your personal information and your right to privacy. If you have any questions or concerns about our policy, or our practices with regards to your personal information, please contact us.

## Information We Collect
We collect personal information that you voluntarily provide to us when you register on the app, express an interest in obtaining information about us or our products and Services, when you participate in activities on the app or otherwise when you contact us.

## How We Use Information
We use personal information collected via our app for a variety of business purposes described below. We process your personal information for these purposes in reliance on our legitimate business interests, in order to enter into or perform a contract with you, with your consent, and/or for compliance with our legal obligations.

## Data Storage & Security
We have implemented appropriate technical and organizational security measures designed to protect the security of any personal information we process. However, despite our safeguards and efforts to secure your information, no electronic transmission over the Internet or information storage technology can be guaranteed to be 100% secure.

## User Rights
In some regions (like the EEA, UK, and Canada), you have certain rights under applicable data protection laws. These may include the right (i) to request access and obtain a copy of your personal information, (ii) to request rectification or erasure; (iii) to restrict the processing of your personal information; and (iv) if applicable, to data portability.

## Children''s Privacy
We do not knowingly solicit data from or market to children under 18 years of age. By using the app, you represent that you are at least 18 or that you are the parent or guardian of such a minor and consent to such minor dependent''s use of the app.

## Changes to this Policy
We may update this privacy notice from time to time. The updated version will be indicated by an updated "Revised" date and the updated version will be effective as soon as it is accessible.

## Contact Information
If you have questions or comments about this notice, you may email us at reallevling@gmail.com.',
    timezone('utc'::text, now()),
    true
)
ON CONFLICT (document_type, version) DO NOTHING;
