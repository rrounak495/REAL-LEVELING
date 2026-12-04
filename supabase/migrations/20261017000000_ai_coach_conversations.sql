-- Migration: 20261017000000_ai_coach_conversations.sql
-- Purpose: Schema for AI Coach persistent conversation history
-- Status: Local additive migration prepared for review (NOT deployed without explicit approval)

CREATE TABLE IF NOT EXISTS public.ai_coach_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL CHECK (char_length(content) <= 4000),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security
ALTER TABLE public.ai_coach_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view their own conversation history only
CREATE POLICY "Users can view their own AI coach messages"
    ON public.ai_coach_messages
    FOR SELECT
    USING (auth.uid() = user_id);

-- RLS Policy: Users can insert their own messages
CREATE POLICY "Users can insert their own AI coach messages"
    ON public.ai_coach_messages
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- RLS Policy: Users can delete their own conversation history
CREATE POLICY "Users can delete their own AI coach messages"
    ON public.ai_coach_messages
    FOR DELETE
    USING (auth.uid() = user_id);

-- Performance Index for chronological chat queries
CREATE INDEX IF NOT EXISTS idx_ai_coach_messages_user_created 
    ON public.ai_coach_messages (user_id, created_at DESC);

-- Grants
GRANT ALL ON TABLE public.ai_coach_messages TO authenticated;
GRANT ALL ON TABLE public.ai_coach_messages TO service_role;

