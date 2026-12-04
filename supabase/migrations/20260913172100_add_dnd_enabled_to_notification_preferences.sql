-- Add dnd_enabled column to notification_preferences
ALTER TABLE public.notification_preferences ADD COLUMN IF NOT EXISTS dnd_enabled BOOLEAN DEFAULT false;
