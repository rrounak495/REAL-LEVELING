-- Sprint 15: Avatar Storage Bucket & Policies Migration
-- Creates the 'avatars' bucket in Supabase storage and configures RLS policies

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Storage Policies for avatars
DO $$
BEGIN
  -- 1. Public Access (SELECT)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Public Access for avatars'
  ) THEN
    CREATE POLICY "Public Access for avatars" 
    ON storage.objects FOR SELECT 
    USING ( bucket_id = 'avatars' );
  END IF;

  -- 2. Authenticated Upload (INSERT)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Authenticated users can upload avatars'
  ) THEN
    CREATE POLICY "Authenticated users can upload avatars" 
    ON storage.objects FOR INSERT 
    TO authenticated 
    WITH CHECK ( 
      bucket_id = 'avatars' 
      AND (storage.foldername(name))[1] = auth.uid()::text 
    );
  END IF;

  -- 3. Authenticated Update (UPDATE)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Users can update their own avatars'
  ) THEN
    CREATE POLICY "Users can update their own avatars" 
    ON storage.objects FOR UPDATE 
    TO authenticated 
    USING ( 
      bucket_id = 'avatars' 
      AND (storage.foldername(name))[1] = auth.uid()::text 
    ) 
    WITH CHECK ( 
      bucket_id = 'avatars' 
      AND (storage.foldername(name))[1] = auth.uid()::text 
    );
  END IF;

  -- 4. Authenticated Delete (DELETE)
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'Users can delete their own avatars'
  ) THEN
    CREATE POLICY "Users can delete their own avatars" 
    ON storage.objects FOR DELETE 
    TO authenticated 
    USING ( 
      bucket_id = 'avatars' 
      AND (storage.foldername(name))[1] = auth.uid()::text 
    );
  END IF;
END $$;
