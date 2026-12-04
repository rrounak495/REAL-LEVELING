-- 20260831000003_sprint_14_fix_mission_update_rls.sql

-- Allow users to update their own personal missions completely
DROP POLICY IF EXISTS "Users can update personal missions" ON public.user_missions;
CREATE POLICY "Users can update personal missions"
    ON public.user_missions
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id AND mission_type = 'personal')
    WITH CHECK (auth.uid() = user_id AND mission_type = 'personal');

-- Allow users to update only metadata and current_progress of system/core missions
-- We use an RPC for this, but since we already have the client calling `updateMission` which does a full row replace (upsert),
-- we should just create a secure RPC and use it. Wait, if the client does a full row replace via `upsert`, RLS `UPDATE` will fire.
-- Supabase RLS for UPDATE doesn't easily restrict WHICH columns are updated unless we use column-level privileges, which is complex.
-- So we will just use the RPC `update_mission_metadata` that we created!
