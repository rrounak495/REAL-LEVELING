-- ============================================================================
-- Migration: 20261018020000_progressive_30_day_challenges_system.sql
-- Real Leveling: PDF-Based 30-Day Progressive Daily Challenge System
-- 
-- Source of Truth: Real_Leveling_Progressive_30_Day_Challenges.pdf
-- Tiers: Beginner, Intermediate, Experienced (30 days x 4 missions = 360 records)
-- Categories & XP:
--   1. Fitness — Strength & Stamina: 30 XP
--   2. Hydration Habit: 20 XP
--   3. Deep Work — Focus Mission: 30 XP
--   4. Mindfulness & Recovery — Mindset Reset: 20 XP
--   Total per day: exactly 100 XP
-- Days 10, 20, 30: Progress Checkpoints
-- Progression: Purely completion-based; passing midnight never advances an incomplete day.
-- Idempotent backfill: Starts all existing users at Day 1 of their saved onboarding tier.
-- ============================================================================

-- 1. CHALLENGE MISSION CATALOG TABLE (360 PDF MISSIONS)
CREATE TABLE IF NOT EXISTS public.challenge_mission_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tier TEXT NOT NULL CHECK (tier IN ('beginner', 'intermediate', 'experienced')),
    day_number INT NOT NULL CHECK (day_number BETWEEN 1 AND 30),
    category TEXT NOT NULL CHECK (category IN ('FITNESS', 'HYDRATION', 'DEEP_WORK', 'MINDFULNESS')),
    category_label TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    xp_reward INT NOT NULL CHECK (xp_reward IN (20, 30)),
    coin_reward INT NOT NULL DEFAULT 5,
    is_checkpoint BOOLEAN NOT NULL DEFAULT false,
    sort_order INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_catalog_tier_day_category UNIQUE (tier, day_number, category)
);

CREATE INDEX IF NOT EXISTS idx_challenge_catalog_tier_day 
ON public.challenge_mission_catalog (tier, day_number);

-- Enable RLS on catalog (public read-only for authenticated users)
ALTER TABLE public.challenge_mission_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read on challenge_mission_catalog" ON public.challenge_mission_catalog;
CREATE POLICY "Allow authenticated read on challenge_mission_catalog"
ON public.challenge_mission_catalog FOR SELECT
TO authenticated, service_role
USING (true);

-- Seed all 360 mission records idempotently
INSERT INTO public.challenge_mission_catalog (
    tier, day_number, category, category_label, title, description, xp_reward, coin_reward, is_checkpoint, sort_order
) VALUES
('beginner', 1, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk comfortably for 8 minutes.', 'Walk comfortably for 8 minutes.', 30, 10, false, 1),
('beginner', 1, 'HYDRATION', 'Hydration Habit', 'Put a cup or bottle where you''ll see it; drink to thirst.', 'Put a cup or bottle where you''ll see it; drink to thirst.', 20, 5, false, 2),
('beginner', 1, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do one 10-minute focus sprint with notifications off.', 'Do one 10-minute focus sprint with notifications off.', 30, 10, false, 3),
('beginner', 1, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 slow, comfortable breaths before your next task.', 'Take 3 slow, comfortable breaths before your next task.', 20, 5, false, 4),
('beginner', 2, 'FITNESS', 'Fitness — Strength & Stamina', '2 rounds: 6 chair sit-to-stands + 6 wall push-ups.', '2 rounds: 6 chair sit-to-stands + 6 wall push-ups.', 30, 10, false, 1),
('beginner', 2, 'HYDRATION', 'Hydration Habit', 'Pair a drink break with waking or breakfast if useful.', 'Pair a drink break with waking or breakfast if useful.', 20, 5, false, 2),
('beginner', 2, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write your top task, then work on it for 12 minutes.', 'Write your top task, then work on it for 12 minutes.', 30, 10, false, 3),
('beginner', 2, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 20, 5, false, 4),
('beginner', 3, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 10 minutes; notice how you feel.', 'Walk 10 minutes; notice how you feel.', 30, 10, false, 1),
('beginner', 3, 'HYDRATION', 'Hydration Habit', 'Take a water break at a natural pause; don''t force extra fluid.', 'Take a water break at a natural pause; don''t force extra fluid.', 20, 5, false, 2),
('beginner', 3, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Put your phone out of reach for one 12-minute sprint.', 'Put your phone out of reach for one 12-minute sprint.', 30, 10, false, 3),
('beginner', 3, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one small win from today.', 'Write one small win from today.', 20, 5, false, 4),
('beginner', 4, 'FITNESS', 'Fitness — Strength & Stamina', '2 rounds: 8 wall push-ups + 8 calf raises.', '2 rounds: 8 wall push-ups + 8 calf raises.', 30, 10, false, 1),
('beginner', 4, 'HYDRATION', 'Hydration Habit', 'Make drinking water accessible during your main activity.', 'Make drinking water accessible during your main activity.', 20, 5, false, 2),
('beginner', 4, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Break a task into 3 actions; start the first for 12 minutes.', 'Break a task into 3 actions; start the first for 12 minutes.', 30, 10, false, 3),
('beginner', 4, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute screen break and relax your shoulders.', 'Take a 2-minute screen break and relax your shoulders.', 20, 5, false, 4),
('beginner', 5, 'FITNESS', 'Fitness — Strength & Stamina', '10 minutes of movement you enjoy.', '10 minutes of movement you enjoy.', 30, 10, false, 1),
('beginner', 5, 'HYDRATION', 'Hydration Habit', 'Notice thirst before/after movement and respond sensibly.', 'Notice thirst before/after movement and respond sensibly.', 20, 5, false, 2),
('beginner', 5, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 15-minute focus block; note what moved forward.', 'Complete a 15-minute focus block; note what moved forward.', 30, 10, false, 3),
('beginner', 5, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Name one thing you want to make easier tomorrow.', 'Name one thing you want to make easier tomorrow.', 20, 5, false, 4),
('beginner', 6, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 10 minutes + 3 minutes gentle mobility.', 'Walk 10 minutes + 3 minutes gentle mobility.', 30, 10, false, 1),
('beginner', 6, 'HYDRATION', 'Hydration Habit', 'Choose one easy hydration cue to repeat tomorrow.', 'Choose one easy hydration cue to repeat tomorrow.', 20, 5, false, 2),
('beginner', 6, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s first action in 3 minutes.', 'Choose tomorrow''s first action in 3 minutes.', 30, 10, false, 3),
('beginner', 6, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('beginner', 7, 'FITNESS', 'Fitness — Strength & Stamina', '2 rounds: 8 chair sit-to-stands, wall push-ups and calf raises.', '2 rounds: 8 chair sit-to-stands, wall push-ups and calf raises.', 30, 10, false, 1),
('beginner', 7, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus block.', 'Keep water accessible during a focus block.', 20, 5, false, 2),
('beginner', 7, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 15-minute sprint before non-urgent messages.', 'Do a 15-minute sprint before non-urgent messages.', 30, 10, false, 3),
('beginner', 7, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one sentence about what matters today.', 'Write one sentence about what matters today.', 20, 5, false, 4),
('beginner', 8, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 12 minutes, or split into two short walks.', 'Walk 12 minutes, or split into two short walks.', 30, 10, false, 1),
('beginner', 8, 'HYDRATION', 'Hydration Habit', 'Pair water access with a meal or snack if useful.', 'Pair water access with a meal or snack if useful.', 20, 5, false, 2),
('beginner', 8, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 30, 10, false, 3),
('beginner', 8, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Try a 2-minute body scan; skip anything uncomfortable.', 'Try a 2-minute body scan; skip anything uncomfortable.', 20, 5, false, 4),
('beginner', 9, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 6 wall push-ups + 6 chair sit-to-stands.', '3 rounds: 6 wall push-ups + 6 chair sit-to-stands.', 30, 10, false, 1),
('beginner', 9, 'HYDRATION', 'Hydration Habit', 'Check whether your routine makes water easy to access.', 'Check whether your routine makes water easy to access.', 20, 5, false, 2),
('beginner', 9, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work for 15 minutes on something you''ve postponed.', 'Work for 15 minutes on something you''ve postponed.', 30, 10, false, 3),
('beginner', 9, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Send a sincere appreciation message if appropriate.', 'Send a sincere appreciation message if appropriate.', 20, 5, false, 4),
('beginner', 10, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: repeat your Day 1 walk and note one improvement.', 'CHECKPOINT: repeat your Day 1 walk and note one improvement.', 30, 10, true, 1),
('beginner', 10, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: choose a hydration cue that fits your day.', 'CHECKPOINT: choose a hydration cue that fits your day.', 20, 5, true, 2),
('beginner', 10, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: name your biggest distraction and one fix.', 'CHECKPOINT: name your biggest distraction and one fix.', 30, 10, true, 3),
('beginner', 10, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: record one win and one small adjustment.', 'CHECKPOINT: record one win and one small adjustment.', 20, 5, true, 4),
('beginner', 11, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 12 minutes; add 3 x 20-second brisk sections if comfortable.', 'Walk 12 minutes; add 3 x 20-second brisk sections if comfortable.', 30, 10, false, 1),
('beginner', 11, 'HYDRATION', 'Hydration Habit', 'Take a drink break when thirsty, especially after activity.', 'Take a drink break when thirsty, especially after activity.', 20, 5, false, 2),
('beginner', 11, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 10-minute sprints with a short break.', 'Complete 2 x 10-minute sprints with a short break.', 30, 10, false, 3),
('beginner', 11, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute pause before switching tasks.', 'Take a 2-minute pause before switching tasks.', 20, 5, false, 4),
('beginner', 12, 'FITNESS', 'Fitness — Strength & Stamina', '2 rounds: 8 chair sit-to-stands + 8 wall push-ups.', '2 rounds: 8 chair sit-to-stands + 8 wall push-ups.', 30, 10, false, 1),
('beginner', 12, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during school, work or errands.', 'Keep water accessible during school, work or errands.', 20, 5, false, 2),
('beginner', 12, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start with the smallest action, then focus for 15 minutes.', 'Start with the smallest action, then focus for 15 minutes.', 30, 10, false, 3),
('beginner', 12, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one worry and a practical next step you control.', 'Write one worry and a practical next step you control.', 20, 5, false, 4),
('beginner', 13, 'FITNESS', 'Fitness — Strength & Stamina', '12 minutes of low-impact cardio at a talkable pace.', '12 minutes of low-impact cardio at a talkable pace.', 30, 10, false, 1),
('beginner', 13, 'HYDRATION', 'Hydration Habit', 'Pause for a drink if thirsty; avoid chugging large amounts.', 'Pause for a drink if thirsty; avoid chugging large amounts.', 20, 5, false, 2),
('beginner', 13, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write distractions down instead of switching tasks.', 'Write distractions down instead of switching tasks.', 30, 10, false, 3),
('beginner', 13, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Spend 3 minutes outside or looking away from a screen if possible.', 'Spend 3 minutes outside or looking away from a screen if possible.', 20, 5, false, 4),
('beginner', 14, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 8 wall push-ups + 8 sit-to-stands.', '3 rounds: 8 wall push-ups + 8 sit-to-stands.', 30, 10, false, 1),
('beginner', 14, 'HYDRATION', 'Hydration Habit', 'Pair water access with a habit you already do.', 'Pair water access with a habit you already do.', 20, 5, false, 2),
('beginner', 14, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete an 18-minute focus block with one clear outcome.', 'Complete an 18-minute focus block with one clear outcome.', 30, 10, false, 3),
('beginner', 14, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice jaw, hand and shoulder tension; relax what you can.', 'Notice jaw, hand and shoulder tension; relax what you can.', 20, 5, false, 4),
('beginner', 15, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 15 minutes, or split it into shorter walks.', 'Walk 15 minutes, or split it into shorter walks.', 30, 10, false, 1),
('beginner', 15, 'HYDRATION', 'Hydration Habit', 'Ensure safe drinking water is accessible during activity.', 'Ensure safe drinking water is accessible during activity.', 20, 5, false, 2),
('beginner', 15, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Plan 3 steps, then work for 18 minutes.', 'Plan 3 steps, then work for 18 minutes.', 30, 10, false, 3),
('beginner', 15, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Record one thing you did even though it felt difficult.', 'Record one thing you did even though it felt difficult.', 20, 5, false, 4),
('beginner', 16, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 5 x 30-sec easy jog + 90-sec walk; alternative: brisk-walk 10 minutes.', 'OPTIONAL: 5 x 30-sec easy jog + 90-sec walk; alternative: brisk-walk 10 minutes.', 30, 10, false, 1),
('beginner', 16, 'HYDRATION', 'Hydration Habit', 'Choose a realistic reminder, not a rigid volume target.', 'Choose a realistic reminder, not a rigid volume target.', 20, 5, false, 2),
('beginner', 16, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 30, 10, false, 3),
('beginner', 16, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a screen-free pause or quiet rest for 3 minutes.', 'Take a screen-free pause or quiet rest for 3 minutes.', 20, 5, false, 4),
('beginner', 17, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 8 sit-to-stands, 8 incline push-ups, 10 calf raises.', '3 rounds: 8 sit-to-stands, 8 incline push-ups, 10 calf raises.', 30, 10, false, 1),
('beginner', 17, 'HYDRATION', 'Hydration Habit', 'Respond to thirst during your normal day.', 'Respond to thirst during your normal day.', 20, 5, false, 2),
('beginner', 17, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint on school, work or a personal goal.', 'Do a 20-minute sprint on school, work or a personal goal.', 30, 10, false, 3),
('beginner', 17, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one realistic, encouraging sentence to yourself.', 'Write one realistic, encouraging sentence to yourself.', 20, 5, false, 4),
('beginner', 18, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 15 minutes; add 4 x 30-sec brisk sections if comfortable.', 'Walk 15 minutes; add 4 x 30-sec brisk sections if comfortable.', 30, 10, false, 1),
('beginner', 18, 'HYDRATION', 'Hydration Habit', 'Take a drink break at a natural task transition.', 'Take a drink break at a natural task transition.', 20, 5, false, 2),
('beginner', 18, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute sprints with a short break.', 'Complete 2 x 12-minute sprints with a short break.', 30, 10, false, 3),
('beginner', 18, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute grounding pause using your senses.', 'Do a 3-minute grounding pause using your senses.', 20, 5, false, 4),
('beginner', 19, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 wall/incline push-ups + 8 sit-to-stands.', '3 rounds: 10 wall/incline push-ups + 8 sit-to-stands.', 30, 10, false, 1),
('beginner', 19, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus sprint.', 'Keep water accessible during a focus sprint.', 20, 5, false, 2),
('beginner', 19, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work 20 minutes before opening entertainment apps.', 'Work 20 minutes before opening entertainment apps.', 30, 10, false, 3),
('beginner', 19, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice one moment you were focused or present.', 'Notice one moment you were focused or present.', 20, 5, false, 4),
('beginner', 20, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: 6 x 30-sec easy jog + 90-sec walk OR 15-minute brisk walk.', 'CHECKPOINT: 6 x 30-sec easy jog + 90-sec walk OR 15-minute brisk walk.', 30, 10, true, 1),
('beginner', 20, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 20, 5, true, 2),
('beginner', 20, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: compare your focus setup with Day 1.', 'CHECKPOINT: compare your focus setup with Day 1.', 30, 10, true, 3),
('beginner', 20, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: write what helped you show up this week.', 'CHECKPOINT: write what helped you show up this week.', 20, 5, true, 4),
('beginner', 21, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 16 minutes; add 4 x 30-sec brisk sections if comfortable.', 'Walk 16 minutes; add 4 x 30-sec brisk sections if comfortable.', 30, 10, false, 1),
('beginner', 21, 'HYDRATION', 'Hydration Habit', 'Check in with thirst and respond.', 'Check in with thirst and respond.', 20, 5, false, 2),
('beginner', 21, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint and define the next action before stopping.', 'Do a 20-minute sprint and define the next action before stopping.', 30, 10, false, 3),
('beginner', 21, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes away from screens before your next task.', 'Take 3 minutes away from screens before your next task.', 20, 5, false, 4),
('beginner', 22, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 incline push-ups, 10 sit-to-stands, 10 calf raises.', '3 rounds: 10 incline push-ups, 10 sit-to-stands, 10 calf raises.', 30, 10, false, 1),
('beginner', 22, 'HYDRATION', 'Hydration Habit', 'Keep water available for your next activity.', 'Keep water available for your next activity.', 20, 5, false, 2),
('beginner', 22, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Review priorities for 4 minutes; defer one nonessential item.', 'Review priorities for 4 minutes; defer one nonessential item.', 30, 10, false, 3),
('beginner', 22, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'List one thing you handled well and one thing to learn.', 'List one thing you handled well and one thing to learn.', 20, 5, false, 4),
('beginner', 23, 'FITNESS', 'Fitness — Strength & Stamina', '15 minutes of a chosen activity at a steady pace.', '15 minutes of a chosen activity at a steady pace.', 30, 10, false, 1),
('beginner', 23, 'HYDRATION', 'Hydration Habit', 'Drink if thirsty after your walk or workout.', 'Drink if thirsty after your walk or workout.', 20, 5, false, 2),
('beginner', 23, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute focus blocks with a short break.', 'Complete 2 x 12-minute focus blocks with a short break.', 30, 10, false, 3),
('beginner', 23, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Ask: what''s the next useful step, not the perfect step?', 'Ask: what''s the next useful step, not the perfect step?', 20, 5, false, 4),
('beginner', 24, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 6 x 45-sec jog + 90-sec walk; alternative: 16-minute brisk walk.', 'OPTIONAL: 6 x 45-sec jog + 90-sec walk; alternative: 16-minute brisk walk.', 30, 10, false, 1),
('beginner', 24, 'HYDRATION', 'Hydration Habit', 'Pair water access with your next meal or break if useful.', 'Pair water access with your next meal or break if useful.', 20, 5, false, 2),
('beginner', 24, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a timer for 20 minutes and keep one task open.', 'Use a timer for 20 minutes and keep one task open.', 30, 10, false, 3),
('beginner', 24, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute mindful walk or seated grounding exercise.', 'Do a 3-minute mindful walk or seated grounding exercise.', 20, 5, false, 4),
('beginner', 25, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 incline push-ups + 10 sit-to-stands.', '3 rounds: 10 incline push-ups + 10 sit-to-stands.', 30, 10, false, 1),
('beginner', 25, 'HYDRATION', 'Hydration Habit', 'Notice whether heat/activity changes thirst and respond sensibly.', 'Notice whether heat/activity changes thirst and respond sensibly.', 20, 5, false, 2),
('beginner', 25, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start an avoided task for 20 minutes—progress, not perfection.', 'Start an avoided task for 20 minutes—progress, not perfection.', 30, 10, false, 3),
('beginner', 25, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one action you took toward a meaningful goal.', 'Write one action you took toward a meaningful goal.', 20, 5, false, 4),
('beginner', 26, 'FITNESS', 'Fitness — Strength & Stamina', 'Walk 16–18 minutes or choose gentle mobility if tired.', 'Walk 16–18 minutes or choose gentle mobility if tired.', 30, 10, false, 1),
('beginner', 26, 'HYDRATION', 'Hydration Habit', 'Use a routine cue without forcing a target.', 'Use a routine cue without forcing a target.', 20, 5, false, 2),
('beginner', 26, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Prepare your workspace, then focus for 20 minutes.', 'Prepare your workspace, then focus for 20 minutes.', 30, 10, false, 3),
('beginner', 26, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('beginner', 27, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 incline push-ups, 10 sit-to-stands, 12 calf raises.', '3 rounds: 10 incline push-ups, 10 sit-to-stands, 12 calf raises.', 30, 10, false, 1),
('beginner', 27, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during your busiest part of the day.', 'Keep water accessible during your busiest part of the day.', 20, 5, false, 2),
('beginner', 27, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 22-minute focus block with notifications silenced.', 'Complete a 22-minute focus block with notifications silenced.', 30, 10, false, 3),
('beginner', 27, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Reflect: what distraction can you make less convenient tomorrow?', 'Reflect: what distraction can you make less convenient tomorrow?', 20, 5, false, 4),
('beginner', 28, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 6 x 60-sec jog + 90-sec walk; alternative: brisk-walk 18 minutes.', 'OPTIONAL: 6 x 60-sec jog + 90-sec walk; alternative: brisk-walk 18 minutes.', 30, 10, false, 1),
('beginner', 28, 'HYDRATION', 'Hydration Habit', 'Pause for a drink when thirsty; avoid overhydrating.', 'Pause for a drink when thirsty; avoid overhydrating.', 20, 5, false, 2),
('beginner', 28, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Finish one small deliverable or next step in 22 minutes.', 'Finish one small deliverable or next step in 22 minutes.', 30, 10, false, 3),
('beginner', 28, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write a short note to your future self about today''s effort.', 'Write a short note to your future self about today''s effort.', 20, 5, false, 4),
('beginner', 29, 'FITNESS', 'Fitness — Strength & Stamina', '18 minutes of safe movement you enjoy.', '18 minutes of safe movement you enjoy.', 30, 10, false, 1),
('beginner', 29, 'HYDRATION', 'Hydration Habit', 'Reflect: what made water easiest to access?', 'Reflect: what made water easiest to access?', 20, 5, false, 2),
('beginner', 29, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 25-minute focus session or 2 x 12 minutes.', 'Do a 25-minute focus session or 2 x 12 minutes.', 30, 10, false, 3),
('beginner', 29, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a calm 3-minute pause and choose a positive next step.', 'Take a calm 3-minute pause and choose a positive next step.', 20, 5, false, 4),
('beginner', 30, 'FITNESS', 'Fitness — Strength & Stamina', 'FINAL CHECKPOINT: repeat a Day 1 activity; note stamina, strength or confidence.', 'FINAL CHECKPOINT: repeat a Day 1 activity; note stamina, strength or confidence.', 30, 10, true, 1),
('beginner', 30, 'HYDRATION', 'Hydration Habit', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 20, 5, true, 2),
('beginner', 30, 'DEEP_WORK', 'Deep Work — Focus Mission', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 30, 10, true, 3),
('beginner', 30, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 20, 5, true, 4),
('intermediate', 1, 'FITNESS', 'Fitness — Strength & Stamina', 'Brisk-walk or cycle 12 minutes at a conversational pace.', 'Brisk-walk or cycle 12 minutes at a conversational pace.', 30, 10, false, 1),
('intermediate', 1, 'HYDRATION', 'Hydration Habit', 'Put a cup or bottle where you''ll see it; drink to thirst.', 'Put a cup or bottle where you''ll see it; drink to thirst.', 20, 5, false, 2),
('intermediate', 1, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do one 10-minute focus sprint with notifications off.', 'Do one 10-minute focus sprint with notifications off.', 30, 10, false, 3),
('intermediate', 1, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 slow, comfortable breaths before your next task.', 'Take 3 slow, comfortable breaths before your next task.', 20, 5, false, 4),
('intermediate', 2, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 8 squats to a comfortable depth + 8 incline push-ups.', '3 rounds: 8 squats to a comfortable depth + 8 incline push-ups.', 30, 10, false, 1),
('intermediate', 2, 'HYDRATION', 'Hydration Habit', 'Pair a drink break with waking or breakfast if useful.', 'Pair a drink break with waking or breakfast if useful.', 20, 5, false, 2),
('intermediate', 2, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write your top task, then work on it for 12 minutes.', 'Write your top task, then work on it for 12 minutes.', 30, 10, false, 3),
('intermediate', 2, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 20, 5, false, 4),
('intermediate', 3, 'FITNESS', 'Fitness — Strength & Stamina', '12 minutes cardio with 4 x 30-sec quicker sections if comfortable.', '12 minutes cardio with 4 x 30-sec quicker sections if comfortable.', 30, 10, false, 1),
('intermediate', 3, 'HYDRATION', 'Hydration Habit', 'Take a water break at a natural pause; don''t force extra fluid.', 'Take a water break at a natural pause; don''t force extra fluid.', 20, 5, false, 2),
('intermediate', 3, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Put your phone out of reach for one 12-minute sprint.', 'Put your phone out of reach for one 12-minute sprint.', 30, 10, false, 3),
('intermediate', 3, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one small win from today.', 'Write one small win from today.', 20, 5, false, 4),
('intermediate', 4, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 squats, 8 incline push-ups, 10 calf raises.', '3 rounds: 10 squats, 8 incline push-ups, 10 calf raises.', 30, 10, false, 1),
('intermediate', 4, 'HYDRATION', 'Hydration Habit', 'Make drinking water accessible during your main activity.', 'Make drinking water accessible during your main activity.', 20, 5, false, 2),
('intermediate', 4, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Break a task into 3 actions; start the first for 12 minutes.', 'Break a task into 3 actions; start the first for 12 minutes.', 30, 10, false, 3),
('intermediate', 4, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute screen break and relax your shoulders.', 'Take a 2-minute screen break and relax your shoulders.', 20, 5, false, 4),
('intermediate', 5, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 6 x 1-min easy jog + 1-min walk OR 15-min brisk walk.', 'OPTIONAL: 6 x 1-min easy jog + 1-min walk OR 15-min brisk walk.', 30, 10, false, 1),
('intermediate', 5, 'HYDRATION', 'Hydration Habit', 'Notice thirst before/after movement and respond sensibly.', 'Notice thirst before/after movement and respond sensibly.', 20, 5, false, 2),
('intermediate', 5, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 15-minute focus block; note what moved forward.', 'Complete a 15-minute focus block; note what moved forward.', 30, 10, false, 3),
('intermediate', 5, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Name one thing you want to make easier tomorrow.', 'Name one thing you want to make easier tomorrow.', 20, 5, false, 4),
('intermediate', 6, 'FITNESS', 'Fitness — Strength & Stamina', '12 minutes mobility + 3 x 20-sec incline plank, if comfortable.', '12 minutes mobility + 3 x 20-sec incline plank, if comfortable.', 30, 10, false, 1),
('intermediate', 6, 'HYDRATION', 'Hydration Habit', 'Choose one easy hydration cue to repeat tomorrow.', 'Choose one easy hydration cue to repeat tomorrow.', 20, 5, false, 2),
('intermediate', 6, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s first action in 3 minutes.', 'Choose tomorrow''s first action in 3 minutes.', 30, 10, false, 3),
('intermediate', 6, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('intermediate', 7, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 squats, 10 incline push-ups, 8 supported reverse steps per side.', '3 rounds: 10 squats, 10 incline push-ups, 8 supported reverse steps per side.', 30, 10, false, 1),
('intermediate', 7, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus block.', 'Keep water accessible during a focus block.', 20, 5, false, 2),
('intermediate', 7, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 15-minute sprint before non-urgent messages.', 'Do a 15-minute sprint before non-urgent messages.', 30, 10, false, 3),
('intermediate', 7, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one sentence about what matters today.', 'Write one sentence about what matters today.', 20, 5, false, 4),
('intermediate', 8, 'FITNESS', 'Fitness — Strength & Stamina', '16 minutes moderate cardio.', '16 minutes moderate cardio.', 30, 10, false, 1),
('intermediate', 8, 'HYDRATION', 'Hydration Habit', 'Pair water access with a meal or snack if useful.', 'Pair water access with a meal or snack if useful.', 20, 5, false, 2),
('intermediate', 8, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 30, 10, false, 3),
('intermediate', 8, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Try a 2-minute body scan; skip anything uncomfortable.', 'Try a 2-minute body scan; skip anything uncomfortable.', 20, 5, false, 4),
('intermediate', 9, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 squats, 10 suitable push-ups, 12 calf raises.', '3 rounds: 10 squats, 10 suitable push-ups, 12 calf raises.', 30, 10, false, 1),
('intermediate', 9, 'HYDRATION', 'Hydration Habit', 'Check whether your routine makes water easy to access.', 'Check whether your routine makes water easy to access.', 20, 5, false, 2),
('intermediate', 9, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work for 15 minutes on something you''ve postponed.', 'Work for 15 minutes on something you''ve postponed.', 30, 10, false, 3),
('intermediate', 9, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Send a sincere appreciation message if appropriate.', 'Send a sincere appreciation message if appropriate.', 20, 5, false, 4),
('intermediate', 10, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: repeat a familiar 12–15 minute session; note improvement.', 'CHECKPOINT: repeat a familiar 12–15 minute session; note improvement.', 30, 10, true, 1),
('intermediate', 10, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: choose a hydration cue that fits your day.', 'CHECKPOINT: choose a hydration cue that fits your day.', 20, 5, true, 2),
('intermediate', 10, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: name your biggest distraction and one fix.', 'CHECKPOINT: name your biggest distraction and one fix.', 30, 10, true, 3),
('intermediate', 10, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: record one win and one small adjustment.', 'CHECKPOINT: record one win and one small adjustment.', 20, 5, true, 4),
('intermediate', 11, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 7 x 1-min easy jog + 90-sec walk OR 16-min brisk walk.', 'OPTIONAL: 7 x 1-min easy jog + 90-sec walk OR 16-min brisk walk.', 30, 10, false, 1),
('intermediate', 11, 'HYDRATION', 'Hydration Habit', 'Take a drink break when thirsty, especially after activity.', 'Take a drink break when thirsty, especially after activity.', 20, 5, false, 2),
('intermediate', 11, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 10-minute sprints with a short break.', 'Complete 2 x 10-minute sprints with a short break.', 30, 10, false, 3),
('intermediate', 11, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute pause before switching tasks.', 'Take a 2-minute pause before switching tasks.', 20, 5, false, 4),
('intermediate', 12, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 incline push-ups, 8 supported reverse steps per side.', '3 rounds: 12 squats, 10 incline push-ups, 8 supported reverse steps per side.', 30, 10, false, 1),
('intermediate', 12, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during school, work or errands.', 'Keep water accessible during school, work or errands.', 20, 5, false, 2),
('intermediate', 12, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start with the smallest action, then focus for 15 minutes.', 'Start with the smallest action, then focus for 15 minutes.', 30, 10, false, 3),
('intermediate', 12, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one worry and a practical next step you control.', 'Write one worry and a practical next step you control.', 20, 5, false, 4),
('intermediate', 13, 'FITNESS', 'Fitness — Strength & Stamina', '18 minutes cardio with 4 x 45-sec quicker intervals if comfortable.', '18 minutes cardio with 4 x 45-sec quicker intervals if comfortable.', 30, 10, false, 1),
('intermediate', 13, 'HYDRATION', 'Hydration Habit', 'Pause for a drink if thirsty; avoid chugging large amounts.', 'Pause for a drink if thirsty; avoid chugging large amounts.', 20, 5, false, 2),
('intermediate', 13, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write distractions down instead of switching tasks.', 'Write distractions down instead of switching tasks.', 30, 10, false, 3),
('intermediate', 13, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Spend 3 minutes outside or looking away from a screen if possible.', 'Spend 3 minutes outside or looking away from a screen if possible.', 20, 5, false, 4),
('intermediate', 14, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 suitable push-ups, 12 calf raises.', '3 rounds: 12 squats, 10 suitable push-ups, 12 calf raises.', 30, 10, false, 1),
('intermediate', 14, 'HYDRATION', 'Hydration Habit', 'Pair water access with a habit you already do.', 'Pair water access with a habit you already do.', 20, 5, false, 2),
('intermediate', 14, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete an 18-minute focus block with one clear outcome.', 'Complete an 18-minute focus block with one clear outcome.', 30, 10, false, 3),
('intermediate', 14, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice jaw, hand and shoulder tension; relax what you can.', 'Notice jaw, hand and shoulder tension; relax what you can.', 20, 5, false, 4),
('intermediate', 15, 'FITNESS', 'Fitness — Strength & Stamina', '18 minutes of walking, cycling or easy jogging based on current ability.', '18 minutes of walking, cycling or easy jogging based on current ability.', 30, 10, false, 1),
('intermediate', 15, 'HYDRATION', 'Hydration Habit', 'Ensure safe drinking water is accessible during activity.', 'Ensure safe drinking water is accessible during activity.', 20, 5, false, 2),
('intermediate', 15, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Plan 3 steps, then work for 18 minutes.', 'Plan 3 steps, then work for 18 minutes.', 30, 10, false, 3),
('intermediate', 15, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Record one thing you did even though it felt difficult.', 'Record one thing you did even though it felt difficult.', 20, 5, false, 4),
('intermediate', 16, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 10 squats, 8 suitable push-ups, 20-sec incline plank.', '3 rounds: 10 squats, 8 suitable push-ups, 20-sec incline plank.', 30, 10, false, 1),
('intermediate', 16, 'HYDRATION', 'Hydration Habit', 'Choose a realistic reminder, not a rigid volume target.', 'Choose a realistic reminder, not a rigid volume target.', 20, 5, false, 2),
('intermediate', 16, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 30, 10, false, 3),
('intermediate', 16, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a screen-free pause or quiet rest for 3 minutes.', 'Take a screen-free pause or quiet rest for 3 minutes.', 20, 5, false, 4),
('intermediate', 17, 'FITNESS', 'Fitness — Strength & Stamina', '20 minutes moderate activity including warm-up/cool-down.', '20 minutes moderate activity including warm-up/cool-down.', 30, 10, false, 1),
('intermediate', 17, 'HYDRATION', 'Hydration Habit', 'Respond to thirst during your normal day.', 'Respond to thirst during your normal day.', 20, 5, false, 2),
('intermediate', 17, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint on school, work or a personal goal.', 'Do a 20-minute sprint on school, work or a personal goal.', 30, 10, false, 3),
('intermediate', 17, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one realistic, encouraging sentence to yourself.', 'Write one realistic, encouraging sentence to yourself.', 20, 5, false, 4),
('intermediate', 18, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 6 x 90-sec easy jog + 90-sec walk OR 18-min brisk walk.', 'OPTIONAL: 6 x 90-sec easy jog + 90-sec walk OR 18-min brisk walk.', 30, 10, false, 1),
('intermediate', 18, 'HYDRATION', 'Hydration Habit', 'Take a drink break at a natural task transition.', 'Take a drink break at a natural task transition.', 20, 5, false, 2),
('intermediate', 18, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute sprints with a short break.', 'Complete 2 x 12-minute sprints with a short break.', 30, 10, false, 3),
('intermediate', 18, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute grounding pause using your senses.', 'Do a 3-minute grounding pause using your senses.', 20, 5, false, 4),
('intermediate', 19, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 suitable push-ups, 10 supported reverse steps per side.', '3 rounds: 12 squats, 10 suitable push-ups, 10 supported reverse steps per side.', 30, 10, false, 1),
('intermediate', 19, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus sprint.', 'Keep water accessible during a focus sprint.', 20, 5, false, 2),
('intermediate', 19, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work 20 minutes before opening entertainment apps.', 'Work 20 minutes before opening entertainment apps.', 30, 10, false, 3),
('intermediate', 19, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice one moment you were focused or present.', 'Notice one moment you were focused or present.', 20, 5, false, 4),
('intermediate', 20, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: safe 20-minute cardio OR repeat a jog/walk session.', 'CHECKPOINT: safe 20-minute cardio OR repeat a jog/walk session.', 30, 10, true, 1),
('intermediate', 20, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 20, 5, true, 2),
('intermediate', 20, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: compare your focus setup with Day 1.', 'CHECKPOINT: compare your focus setup with Day 1.', 30, 10, true, 3),
('intermediate', 20, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: write what helped you show up this week.', 'CHECKPOINT: write what helped you show up this week.', 20, 5, true, 4),
('intermediate', 21, 'FITNESS', 'Fitness — Strength & Stamina', '20 minutes cardio with 5 x 45-sec controlled faster intervals.', '20 minutes cardio with 5 x 45-sec controlled faster intervals.', 30, 10, false, 1),
('intermediate', 21, 'HYDRATION', 'Hydration Habit', 'Check in with thirst and respond.', 'Check in with thirst and respond.', 20, 5, false, 2),
('intermediate', 21, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint and define the next action before stopping.', 'Do a 20-minute sprint and define the next action before stopping.', 30, 10, false, 3),
('intermediate', 21, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes away from screens before your next task.', 'Take 3 minutes away from screens before your next task.', 20, 5, false, 4),
('intermediate', 22, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 suitable push-ups, 12 calf raises.', '3 rounds: 12 squats, 10 suitable push-ups, 12 calf raises.', 30, 10, false, 1),
('intermediate', 22, 'HYDRATION', 'Hydration Habit', 'Keep water available for your next activity.', 'Keep water available for your next activity.', 20, 5, false, 2),
('intermediate', 22, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Review priorities for 4 minutes; defer one nonessential item.', 'Review priorities for 4 minutes; defer one nonessential item.', 30, 10, false, 3),
('intermediate', 22, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'List one thing you handled well and one thing to learn.', 'List one thing you handled well and one thing to learn.', 20, 5, false, 4),
('intermediate', 23, 'FITNESS', 'Fitness — Strength & Stamina', '20 minutes of sport, dance, cycling, brisk walking or easy running.', '20 minutes of sport, dance, cycling, brisk walking or easy running.', 30, 10, false, 1),
('intermediate', 23, 'HYDRATION', 'Hydration Habit', 'Drink if thirsty after your walk or workout.', 'Drink if thirsty after your walk or workout.', 20, 5, false, 2),
('intermediate', 23, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute focus blocks with a short break.', 'Complete 2 x 12-minute focus blocks with a short break.', 30, 10, false, 3),
('intermediate', 23, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Ask: what''s the next useful step, not the perfect step?', 'Ask: what''s the next useful step, not the perfect step?', 20, 5, false, 4),
('intermediate', 24, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 5 x 2-min easy jog + 90-sec walk OR 20-min brisk walk.', 'OPTIONAL: 5 x 2-min easy jog + 90-sec walk OR 20-min brisk walk.', 30, 10, false, 1),
('intermediate', 24, 'HYDRATION', 'Hydration Habit', 'Pair water access with your next meal or break if useful.', 'Pair water access with your next meal or break if useful.', 20, 5, false, 2),
('intermediate', 24, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a timer for 20 minutes and keep one task open.', 'Use a timer for 20 minutes and keep one task open.', 30, 10, false, 3),
('intermediate', 24, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute mindful walk or seated grounding exercise.', 'Do a 3-minute mindful walk or seated grounding exercise.', 20, 5, false, 4),
('intermediate', 25, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 suitable push-ups, 25-sec incline plank.', '3 rounds: 12 squats, 10 suitable push-ups, 25-sec incline plank.', 30, 10, false, 1),
('intermediate', 25, 'HYDRATION', 'Hydration Habit', 'Notice whether heat/activity changes thirst and respond sensibly.', 'Notice whether heat/activity changes thirst and respond sensibly.', 20, 5, false, 2),
('intermediate', 25, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start an avoided task for 20 minutes—progress, not perfection.', 'Start an avoided task for 20 minutes—progress, not perfection.', 30, 10, false, 3),
('intermediate', 25, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one action you took toward a meaningful goal.', 'Write one action you took toward a meaningful goal.', 20, 5, false, 4),
('intermediate', 26, 'FITNESS', 'Fitness — Strength & Stamina', '20 minutes sustainable activity; modify if uncomfortable.', '20 minutes sustainable activity; modify if uncomfortable.', 30, 10, false, 1),
('intermediate', 26, 'HYDRATION', 'Hydration Habit', 'Use a routine cue without forcing a target.', 'Use a routine cue without forcing a target.', 20, 5, false, 2),
('intermediate', 26, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Prepare your workspace, then focus for 20 minutes.', 'Prepare your workspace, then focus for 20 minutes.', 30, 10, false, 3),
('intermediate', 26, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('intermediate', 27, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 14 squats, 10 suitable push-ups, 8 supported reverse steps per side.', '3 rounds: 14 squats, 10 suitable push-ups, 8 supported reverse steps per side.', 30, 10, false, 1),
('intermediate', 27, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during your busiest part of the day.', 'Keep water accessible during your busiest part of the day.', 20, 5, false, 2),
('intermediate', 27, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 22-minute focus block with notifications silenced.', 'Complete a 22-minute focus block with notifications silenced.', 30, 10, false, 3),
('intermediate', 27, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Reflect: what distraction can you make less convenient tomorrow?', 'Reflect: what distraction can you make less convenient tomorrow?', 20, 5, false, 4),
('intermediate', 28, 'FITNESS', 'Fitness — Strength & Stamina', '22 minutes cardio, steady or with comfortable intervals.', '22 minutes cardio, steady or with comfortable intervals.', 30, 10, false, 1),
('intermediate', 28, 'HYDRATION', 'Hydration Habit', 'Pause for a drink when thirsty; avoid overhydrating.', 'Pause for a drink when thirsty; avoid overhydrating.', 20, 5, false, 2),
('intermediate', 28, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Finish one small deliverable or next step in 22 minutes.', 'Finish one small deliverable or next step in 22 minutes.', 30, 10, false, 3),
('intermediate', 28, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write a short note to your future self about today''s effort.', 'Write a short note to your future self about today''s effort.', 20, 5, false, 4),
('intermediate', 29, 'FITNESS', 'Fitness — Strength & Stamina', 'Repeat your most achievable workout; improve technique, not maximum effort.', 'Repeat your most achievable workout; improve technique, not maximum effort.', 30, 10, false, 1),
('intermediate', 29, 'HYDRATION', 'Hydration Habit', 'Reflect: what made water easiest to access?', 'Reflect: what made water easiest to access?', 20, 5, false, 2),
('intermediate', 29, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 25-minute focus session or 2 x 12 minutes.', 'Do a 25-minute focus session or 2 x 12 minutes.', 30, 10, false, 3),
('intermediate', 29, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a calm 3-minute pause and choose a positive next step.', 'Take a calm 3-minute pause and choose a positive next step.', 20, 5, false, 4),
('intermediate', 30, 'FITNESS', 'Fitness — Strength & Stamina', 'FINAL CHECKPOINT: comfortable 20-minute activity; compare with Day 1.', 'FINAL CHECKPOINT: comfortable 20-minute activity; compare with Day 1.', 30, 10, true, 1),
('intermediate', 30, 'HYDRATION', 'Hydration Habit', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 20, 5, true, 2),
('intermediate', 30, 'DEEP_WORK', 'Deep Work — Focus Mission', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 30, 10, true, 3),
('intermediate', 30, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 20, 5, true, 4),
('experienced', 1, 'FITNESS', 'Fitness — Strength & Stamina', '18 minutes moderate cardio or a familiar strength session with warm-up.', '18 minutes moderate cardio or a familiar strength session with warm-up.', 30, 10, false, 1),
('experienced', 1, 'HYDRATION', 'Hydration Habit', 'Put a cup or bottle where you''ll see it; drink to thirst.', 'Put a cup or bottle where you''ll see it; drink to thirst.', 20, 5, false, 2),
('experienced', 1, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do one 10-minute focus sprint with notifications off.', 'Do one 10-minute focus sprint with notifications off.', 30, 10, false, 3),
('experienced', 1, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 slow, comfortable breaths before your next task.', 'Take 3 slow, comfortable breaths before your next task.', 20, 5, false, 4),
('experienced', 2, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 8–12 suitable push-ups, 12 calf raises.', '3 rounds: 12 squats, 8–12 suitable push-ups, 12 calf raises.', 30, 10, false, 1),
('experienced', 2, 'HYDRATION', 'Hydration Habit', 'Pair a drink break with waking or breakfast if useful.', 'Pair a drink break with waking or breakfast if useful.', 20, 5, false, 2),
('experienced', 2, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write your top task, then work on it for 12 minutes.', 'Write your top task, then work on it for 12 minutes.', 30, 10, false, 3),
('experienced', 2, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 'Do a 60-second sensory reset: notice sights, sounds and sensations.', 20, 5, false, 4),
('experienced', 3, 'FITNESS', 'Fitness — Strength & Stamina', '18 minutes cardio with 5 x 45-sec controlled faster sections.', '18 minutes cardio with 5 x 45-sec controlled faster sections.', 30, 10, false, 1),
('experienced', 3, 'HYDRATION', 'Hydration Habit', 'Take a water break at a natural pause; don''t force extra fluid.', 'Take a water break at a natural pause; don''t force extra fluid.', 20, 5, false, 2),
('experienced', 3, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Put your phone out of reach for one 12-minute sprint.', 'Put your phone out of reach for one 12-minute sprint.', 30, 10, false, 3),
('experienced', 3, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one small win from today.', 'Write one small win from today.', 20, 5, false, 4),
('experienced', 4, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 12 squats, 10 push-ups, 10 reverse steps per side.', '3 rounds: 12 squats, 10 push-ups, 10 reverse steps per side.', 30, 10, false, 1),
('experienced', 4, 'HYDRATION', 'Hydration Habit', 'Make drinking water accessible during your main activity.', 'Make drinking water accessible during your main activity.', 20, 5, false, 2),
('experienced', 4, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Break a task into 3 actions; start the first for 12 minutes.', 'Break a task into 3 actions; start the first for 12 minutes.', 30, 10, false, 3),
('experienced', 4, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute screen break and relax your shoulders.', 'Take a 2-minute screen break and relax your shoulders.', 20, 5, false, 4),
('experienced', 5, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 6 x 2-min easy run + 1-min walk OR 20-min low-impact cardio.', 'OPTIONAL: 6 x 2-min easy run + 1-min walk OR 20-min low-impact cardio.', 30, 10, false, 1),
('experienced', 5, 'HYDRATION', 'Hydration Habit', 'Notice thirst before/after movement and respond sensibly.', 'Notice thirst before/after movement and respond sensibly.', 20, 5, false, 2),
('experienced', 5, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 15-minute focus block; note what moved forward.', 'Complete a 15-minute focus block; note what moved forward.', 30, 10, false, 3),
('experienced', 5, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Name one thing you want to make easier tomorrow.', 'Name one thing you want to make easier tomorrow.', 20, 5, false, 4),
('experienced', 6, 'FITNESS', 'Fitness — Strength & Stamina', '15 minutes mobility + 3 controlled core sets suited to you.', '15 minutes mobility + 3 controlled core sets suited to you.', 30, 10, false, 1),
('experienced', 6, 'HYDRATION', 'Hydration Habit', 'Choose one easy hydration cue to repeat tomorrow.', 'Choose one easy hydration cue to repeat tomorrow.', 20, 5, false, 2),
('experienced', 6, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s first action in 3 minutes.', 'Choose tomorrow''s first action in 3 minutes.', 30, 10, false, 3),
('experienced', 6, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('experienced', 7, 'FITNESS', 'Fitness — Strength & Stamina', '4 rounds: 10 squats, 10 push-ups, 12 calf raises.', '4 rounds: 10 squats, 10 push-ups, 12 calf raises.', 30, 10, false, 1),
('experienced', 7, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus block.', 'Keep water accessible during a focus block.', 20, 5, false, 2),
('experienced', 7, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 15-minute sprint before non-urgent messages.', 'Do a 15-minute sprint before non-urgent messages.', 30, 10, false, 3),
('experienced', 7, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one sentence about what matters today.', 'Write one sentence about what matters today.', 20, 5, false, 4),
('experienced', 8, 'FITNESS', 'Fitness — Strength & Stamina', '22 minutes moderate, sustainable cardio.', '22 minutes moderate, sustainable cardio.', 30, 10, false, 1),
('experienced', 8, 'HYDRATION', 'Hydration Habit', 'Pair water access with a meal or snack if useful.', 'Pair water access with a meal or snack if useful.', 20, 5, false, 2),
('experienced', 8, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 'Use a 2-minute setup ritual, then focus for 15 minutes.', 30, 10, false, 3),
('experienced', 8, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Try a 2-minute body scan; skip anything uncomfortable.', 'Try a 2-minute body scan; skip anything uncomfortable.', 20, 5, false, 4),
('experienced', 9, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 14 squats, 10–12 push-ups, 12 reverse steps per side.', '3 rounds: 14 squats, 10–12 push-ups, 12 reverse steps per side.', 30, 10, false, 1),
('experienced', 9, 'HYDRATION', 'Hydration Habit', 'Check whether your routine makes water easy to access.', 'Check whether your routine makes water easy to access.', 20, 5, false, 2),
('experienced', 9, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work for 15 minutes on something you''ve postponed.', 'Work for 15 minutes on something you''ve postponed.', 30, 10, false, 3),
('experienced', 9, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Send a sincere appreciation message if appropriate.', 'Send a sincere appreciation message if appropriate.', 20, 5, false, 4),
('experienced', 10, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: repeat a familiar 18–20 minute session; assess form and effort.', 'CHECKPOINT: repeat a familiar 18–20 minute session; assess form and effort.', 30, 10, true, 1),
('experienced', 10, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: choose a hydration cue that fits your day.', 'CHECKPOINT: choose a hydration cue that fits your day.', 20, 5, true, 2),
('experienced', 10, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: name your biggest distraction and one fix.', 'CHECKPOINT: name your biggest distraction and one fix.', 30, 10, true, 3),
('experienced', 10, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: record one win and one small adjustment.', 'CHECKPOINT: record one win and one small adjustment.', 20, 5, true, 4),
('experienced', 11, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 5 x 3-min easy run + 1-min walk OR 22-min low-impact cardio.', 'OPTIONAL: 5 x 3-min easy run + 1-min walk OR 22-min low-impact cardio.', 30, 10, false, 1),
('experienced', 11, 'HYDRATION', 'Hydration Habit', 'Take a drink break when thirsty, especially after activity.', 'Take a drink break when thirsty, especially after activity.', 20, 5, false, 2),
('experienced', 11, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 10-minute sprints with a short break.', 'Complete 2 x 10-minute sprints with a short break.', 30, 10, false, 3),
('experienced', 11, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a 2-minute pause before switching tasks.', 'Take a 2-minute pause before switching tasks.', 20, 5, false, 4),
('experienced', 12, 'FITNESS', 'Fitness — Strength & Stamina', '4 rounds: 10 squats, 10 push-ups, 10 reverse steps per side.', '4 rounds: 10 squats, 10 push-ups, 10 reverse steps per side.', 30, 10, false, 1),
('experienced', 12, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during school, work or errands.', 'Keep water accessible during school, work or errands.', 20, 5, false, 2),
('experienced', 12, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start with the smallest action, then focus for 15 minutes.', 'Start with the smallest action, then focus for 15 minutes.', 30, 10, false, 3),
('experienced', 12, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one worry and a practical next step you control.', 'Write one worry and a practical next step you control.', 20, 5, false, 4),
('experienced', 13, 'FITNESS', 'Fitness — Strength & Stamina', '22 minutes cardio with 5 x 1-min controlled faster sections.', '22 minutes cardio with 5 x 1-min controlled faster sections.', 30, 10, false, 1),
('experienced', 13, 'HYDRATION', 'Hydration Habit', 'Pause for a drink if thirsty; avoid chugging large amounts.', 'Pause for a drink if thirsty; avoid chugging large amounts.', 20, 5, false, 2),
('experienced', 13, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Write distractions down instead of switching tasks.', 'Write distractions down instead of switching tasks.', 30, 10, false, 3),
('experienced', 13, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Spend 3 minutes outside or looking away from a screen if possible.', 'Spend 3 minutes outside or looking away from a screen if possible.', 20, 5, false, 4),
('experienced', 14, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 15 squats, 12 suitable push-ups, 15 calf raises.', '3 rounds: 15 squats, 12 suitable push-ups, 15 calf raises.', 30, 10, false, 1),
('experienced', 14, 'HYDRATION', 'Hydration Habit', 'Pair water access with a habit you already do.', 'Pair water access with a habit you already do.', 20, 5, false, 2),
('experienced', 14, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete an 18-minute focus block with one clear outcome.', 'Complete an 18-minute focus block with one clear outcome.', 30, 10, false, 3),
('experienced', 14, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice jaw, hand and shoulder tension; relax what you can.', 'Notice jaw, hand and shoulder tension; relax what you can.', 20, 5, false, 4),
('experienced', 15, 'FITNESS', 'Fitness — Strength & Stamina', 'Easy 10–15 minute run only if already adapted; otherwise brisk-walk/cycle.', 'Easy 10–15 minute run only if already adapted; otherwise brisk-walk/cycle.', 30, 10, false, 1),
('experienced', 15, 'HYDRATION', 'Hydration Habit', 'Ensure safe drinking water is accessible during activity.', 'Ensure safe drinking water is accessible during activity.', 20, 5, false, 2),
('experienced', 15, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Plan 3 steps, then work for 18 minutes.', 'Plan 3 steps, then work for 18 minutes.', 30, 10, false, 3),
('experienced', 15, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Record one thing you did even though it felt difficult.', 'Record one thing you did even though it felt difficult.', 20, 5, false, 4),
('experienced', 16, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds of squats, push-ups and core work; stop before form breaks.', '3 rounds of squats, push-ups and core work; stop before form breaks.', 30, 10, false, 1),
('experienced', 16, 'HYDRATION', 'Hydration Habit', 'Choose a realistic reminder, not a rigid volume target.', 'Choose a realistic reminder, not a rigid volume target.', 20, 5, false, 2),
('experienced', 16, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 'Choose tomorrow''s priority and prepare materials in 4 minutes.', 30, 10, false, 3),
('experienced', 16, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a screen-free pause or quiet rest for 3 minutes.', 'Take a screen-free pause or quiet rest for 3 minutes.', 20, 5, false, 4),
('experienced', 17, 'FITNESS', 'Fitness — Strength & Stamina', '25 minutes moderate cardio including warm-up/cool-down.', '25 minutes moderate cardio including warm-up/cool-down.', 30, 10, false, 1),
('experienced', 17, 'HYDRATION', 'Hydration Habit', 'Respond to thirst during your normal day.', 'Respond to thirst during your normal day.', 20, 5, false, 2),
('experienced', 17, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint on school, work or a personal goal.', 'Do a 20-minute sprint on school, work or a personal goal.', 30, 10, false, 3),
('experienced', 17, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one realistic, encouraging sentence to yourself.', 'Write one realistic, encouraging sentence to yourself.', 20, 5, false, 4),
('experienced', 18, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 4 x 4-min easy run + 90-sec walk OR 25-min equivalent cardio.', 'OPTIONAL: 4 x 4-min easy run + 90-sec walk OR 25-min equivalent cardio.', 30, 10, false, 1),
('experienced', 18, 'HYDRATION', 'Hydration Habit', 'Take a drink break at a natural task transition.', 'Take a drink break at a natural task transition.', 20, 5, false, 2),
('experienced', 18, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute sprints with a short break.', 'Complete 2 x 12-minute sprints with a short break.', 30, 10, false, 3),
('experienced', 18, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute grounding pause using your senses.', 'Do a 3-minute grounding pause using your senses.', 20, 5, false, 4),
('experienced', 19, 'FITNESS', 'Fitness — Strength & Stamina', '4 rounds: 12 squats, 10–12 push-ups, 12 reverse steps per side.', '4 rounds: 12 squats, 10–12 push-ups, 12 reverse steps per side.', 30, 10, false, 1),
('experienced', 19, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during a focus sprint.', 'Keep water accessible during a focus sprint.', 20, 5, false, 2),
('experienced', 19, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Work 20 minutes before opening entertainment apps.', 'Work 20 minutes before opening entertainment apps.', 30, 10, false, 3),
('experienced', 19, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Notice one moment you were focused or present.', 'Notice one moment you were focused or present.', 20, 5, false, 4),
('experienced', 20, 'FITNESS', 'Fitness — Strength & Stamina', 'CHECKPOINT: safe 25-minute cardio or repeat your preferred run/walk session.', 'CHECKPOINT: safe 25-minute cardio or repeat your preferred run/walk session.', 30, 10, true, 1),
('experienced', 20, 'HYDRATION', 'Hydration Habit', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 'CHECKPOINT: keep the cue that felt natural; adjust what didn''t.', 20, 5, true, 2),
('experienced', 20, 'DEEP_WORK', 'Deep Work — Focus Mission', 'CHECKPOINT: compare your focus setup with Day 1.', 'CHECKPOINT: compare your focus setup with Day 1.', 30, 10, true, 3),
('experienced', 20, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'CHECKPOINT: write what helped you show up this week.', 'CHECKPOINT: write what helped you show up this week.', 20, 5, true, 4),
('experienced', 21, 'FITNESS', 'Fitness — Strength & Stamina', '25 minutes cardio with 6 x 1-min controlled faster sections.', '25 minutes cardio with 6 x 1-min controlled faster sections.', 30, 10, false, 1),
('experienced', 21, 'HYDRATION', 'Hydration Habit', 'Check in with thirst and respond.', 'Check in with thirst and respond.', 20, 5, false, 2),
('experienced', 21, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 20-minute sprint and define the next action before stopping.', 'Do a 20-minute sprint and define the next action before stopping.', 30, 10, false, 3),
('experienced', 21, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes away from screens before your next task.', 'Take 3 minutes away from screens before your next task.', 20, 5, false, 4),
('experienced', 22, 'FITNESS', 'Fitness — Strength & Stamina', '3 rounds: 15 squats, 12 suitable push-ups, 15 calf raises.', '3 rounds: 15 squats, 12 suitable push-ups, 15 calf raises.', 30, 10, false, 1),
('experienced', 22, 'HYDRATION', 'Hydration Habit', 'Keep water available for your next activity.', 'Keep water available for your next activity.', 20, 5, false, 2),
('experienced', 22, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Review priorities for 4 minutes; defer one nonessential item.', 'Review priorities for 4 minutes; defer one nonessential item.', 30, 10, false, 3),
('experienced', 22, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'List one thing you handled well and one thing to learn.', 'List one thing you handled well and one thing to learn.', 20, 5, false, 4),
('experienced', 23, 'FITNESS', 'Fitness — Strength & Stamina', '25 minutes of sport, cycling, running or familiar activity.', '25 minutes of sport, cycling, running or familiar activity.', 30, 10, false, 1),
('experienced', 23, 'HYDRATION', 'Hydration Habit', 'Drink if thirsty after your walk or workout.', 'Drink if thirsty after your walk or workout.', 20, 5, false, 2),
('experienced', 23, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete 2 x 12-minute focus blocks with a short break.', 'Complete 2 x 12-minute focus blocks with a short break.', 30, 10, false, 3),
('experienced', 23, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Ask: what''s the next useful step, not the perfect step?', 'Ask: what''s the next useful step, not the perfect step?', 20, 5, false, 4),
('experienced', 24, 'FITNESS', 'Fitness — Strength & Stamina', 'Easy 15–20 minute run only if currently adapted; otherwise 25-min low-impact cardio.', 'Easy 15–20 minute run only if currently adapted; otherwise 25-min low-impact cardio.', 30, 10, false, 1),
('experienced', 24, 'HYDRATION', 'Hydration Habit', 'Pair water access with your next meal or break if useful.', 'Pair water access with your next meal or break if useful.', 20, 5, false, 2),
('experienced', 24, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Use a timer for 20 minutes and keep one task open.', 'Use a timer for 20 minutes and keep one task open.', 30, 10, false, 3),
('experienced', 24, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Do a 3-minute mindful walk or seated grounding exercise.', 'Do a 3-minute mindful walk or seated grounding exercise.', 20, 5, false, 4),
('experienced', 25, 'FITNESS', 'Fitness — Strength & Stamina', '4 rounds: 12 squats, 12 suitable push-ups and controlled core work.', '4 rounds: 12 squats, 12 suitable push-ups and controlled core work.', 30, 10, false, 1),
('experienced', 25, 'HYDRATION', 'Hydration Habit', 'Notice whether heat/activity changes thirst and respond sensibly.', 'Notice whether heat/activity changes thirst and respond sensibly.', 20, 5, false, 2),
('experienced', 25, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Start an avoided task for 20 minutes—progress, not perfection.', 'Start an avoided task for 20 minutes—progress, not perfection.', 30, 10, false, 3),
('experienced', 25, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write one action you took toward a meaningful goal.', 'Write one action you took toward a meaningful goal.', 20, 5, false, 4),
('experienced', 26, 'FITNESS', 'Fitness — Strength & Stamina', '25 minutes sustainable cardio, steady or controlled intervals.', '25 minutes sustainable cardio, steady or controlled intervals.', 30, 10, false, 1),
('experienced', 26, 'HYDRATION', 'Hydration Habit', 'Use a routine cue without forcing a target.', 'Use a routine cue without forcing a target.', 20, 5, false, 2),
('experienced', 26, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Prepare your workspace, then focus for 20 minutes.', 'Prepare your workspace, then focus for 20 minutes.', 30, 10, false, 3),
('experienced', 26, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 'Take 3 minutes for quiet rest, stretching or comfortable breathing.', 20, 5, false, 4),
('experienced', 27, 'FITNESS', 'Fitness — Strength & Stamina', '4 rounds: 12–15 squats, 10–12 push-ups, 12 reverse steps per side.', '4 rounds: 12–15 squats, 10–12 push-ups, 12 reverse steps per side.', 30, 10, false, 1),
('experienced', 27, 'HYDRATION', 'Hydration Habit', 'Keep water accessible during your busiest part of the day.', 'Keep water accessible during your busiest part of the day.', 20, 5, false, 2),
('experienced', 27, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Complete a 22-minute focus block with notifications silenced.', 'Complete a 22-minute focus block with notifications silenced.', 30, 10, false, 3),
('experienced', 27, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Reflect: what distraction can you make less convenient tomorrow?', 'Reflect: what distraction can you make less convenient tomorrow?', 20, 5, false, 4),
('experienced', 28, 'FITNESS', 'Fitness — Strength & Stamina', 'OPTIONAL: 3 x 5-min easy run + 2-min walk OR 25-min equivalent cardio.', 'OPTIONAL: 3 x 5-min easy run + 2-min walk OR 25-min equivalent cardio.', 30, 10, false, 1),
('experienced', 28, 'HYDRATION', 'Hydration Habit', 'Pause for a drink when thirsty; avoid overhydrating.', 'Pause for a drink when thirsty; avoid overhydrating.', 20, 5, false, 2),
('experienced', 28, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Finish one small deliverable or next step in 22 minutes.', 'Finish one small deliverable or next step in 22 minutes.', 30, 10, false, 3),
('experienced', 28, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Write a short note to your future self about today''s effort.', 'Write a short note to your future self about today''s effort.', 20, 5, false, 4),
('experienced', 29, 'FITNESS', 'Fitness — Strength & Stamina', 'Repeat your strongest sustainable session; focus on technique, not a record.', 'Repeat your strongest sustainable session; focus on technique, not a record.', 30, 10, false, 1),
('experienced', 29, 'HYDRATION', 'Hydration Habit', 'Reflect: what made water easiest to access?', 'Reflect: what made water easiest to access?', 20, 5, false, 2),
('experienced', 29, 'DEEP_WORK', 'Deep Work — Focus Mission', 'Do a 25-minute focus session or 2 x 12 minutes.', 'Do a 25-minute focus session or 2 x 12 minutes.', 30, 10, false, 3),
('experienced', 29, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'Take a calm 3-minute pause and choose a positive next step.', 'Take a calm 3-minute pause and choose a positive next step.', 20, 5, false, 4),
('experienced', 30, 'FITNESS', 'Fitness — Strength & Stamina', 'FINAL CHECKPOINT: 25 minutes safe moderate activity; record progress.', 'FINAL CHECKPOINT: 25 minutes safe moderate activity; record progress.', 30, 10, true, 1),
('experienced', 30, 'HYDRATION', 'Hydration Habit', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 'FINAL CHECKPOINT: choose a simple hydration cue to keep.', 20, 5, true, 2),
('experienced', 30, 'DEEP_WORK', 'Deep Work — Focus Mission', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 'FINAL CHECKPOINT: write one focus rule to keep next month.', 30, 10, true, 3),
('experienced', 30, 'MINDFULNESS', 'Mindfulness & Recovery — Mindset Reset', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 'FINAL CHECKPOINT: write 3 wins, 1 lesson and 1 habit to continue.', 20, 5, true, 4)
ON CONFLICT (tier, day_number, category) DO UPDATE
SET category_label = EXCLUDED.category_label,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    xp_reward = EXCLUDED.xp_reward,
    coin_reward = EXCLUDED.coin_reward,
    is_checkpoint = EXCLUDED.is_checkpoint,
    sort_order = EXCLUDED.sort_order;


-- 2. USER CHALLENGE STATE TABLE
CREATE TABLE IF NOT EXISTS public.user_challenge_state (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    tier TEXT NOT NULL CHECK (tier IN ('beginner', 'intermediate', 'experienced')),
    current_cycle INT NOT NULL DEFAULT 1,
    current_day INT NOT NULL DEFAULT 1 CHECK (current_day BETWEEN 1 AND 30),
    day_status TEXT NOT NULL DEFAULT 'in_progress' CHECK (day_status IN ('in_progress', 'completed')),
    current_day_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_completed_at TIMESTAMPTZ,
    cycle_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    cycle_completed_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_challenge_state_tier_day 
ON public.user_challenge_state (user_id, tier, current_day);

ALTER TABLE public.user_challenge_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own challenge state" ON public.user_challenge_state;
CREATE POLICY "Users can view own challenge state"
ON public.user_challenge_state FOR SELECT
TO authenticated, service_role
USING (auth.uid() = user_id OR auth.uid() IS NULL);

DROP POLICY IF EXISTS "Users can update own challenge state" ON public.user_challenge_state;
CREATE POLICY "Users can update own challenge state"
ON public.user_challenge_state FOR UPDATE
TO authenticated, service_role
USING (auth.uid() = user_id OR auth.uid() IS NULL);


-- 3. ENSURE METADATA COLUMN ON REWARDS_HISTORY FOR PROGRESS DETAIL AUDITING
ALTER TABLE public.rewards_history ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;


-- 4. AUTHORITATIVE GET OR CREATE USER CHALLENGE STATE RPC
CREATE OR REPLACE FUNCTION public.get_or_create_user_challenge_state(
    p_user_id UUID,
    p_desired_tier TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_state public.user_challenge_state%ROWTYPE;
    v_profile_tier TEXT;
    v_chosen_tier TEXT;
    v_onboarding_status TEXT;
BEGIN
    SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', true,
            'user_id', v_state.user_id,
            'tier', v_state.tier,
            'current_cycle', v_state.current_cycle,
            'current_day', v_state.current_day,
            'day_status', v_state.day_status,
            'current_day_started_at', v_state.current_day_started_at,
            'last_completed_at', v_state.last_completed_at,
            'cycle_started_at', v_state.cycle_started_at,
            'cycle_completed_at', v_state.cycle_completed_at,
            'requires_tier_selection', false
        );
    END IF;

    -- Read saved tier and onboarding status from profile
    SELECT fitness_experience, onboarding_status 
    INTO v_profile_tier, v_onboarding_status
    FROM public.profiles 
    WHERE id = p_user_id;

    -- Map tier safely
    v_chosen_tier := lower(COALESCE(p_desired_tier, v_profile_tier, ''));
    IF v_chosen_tier = 'advanced' THEN
        v_chosen_tier := 'experienced';
    END IF;

    IF v_chosen_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
        IF v_onboarding_status = 'COMPLETED' THEN
            v_chosen_tier := 'beginner';
        ELSE
            -- User must complete tier selection in onboarding
            RETURN jsonb_build_object(
                'success', false,
                'requires_tier_selection', true,
                'message', 'User must select fitness experience tier in onboarding'
            );
        END IF;
    END IF;

    INSERT INTO public.user_challenge_state (
        user_id, tier, current_cycle, current_day, day_status, current_day_started_at, cycle_started_at, created_at, updated_at
    ) VALUES (
        p_user_id, v_chosen_tier, 1, 1, 'in_progress', now(), now(), now(), now()
    )
    ON CONFLICT (user_id) DO NOTHING
    RETURNING * INTO v_state;

    IF v_state.user_id IS NULL THEN
        SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', v_state.user_id,
        'tier', v_state.tier,
        'current_cycle', v_state.current_cycle,
        'current_day', v_state.current_day,
        'day_status', v_state.day_status,
        'current_day_started_at', v_state.current_day_started_at,
        'last_completed_at', v_state.last_completed_at,
        'cycle_started_at', v_state.cycle_started_at,
        'cycle_completed_at', v_state.cycle_completed_at,
        'requires_tier_selection', false
    );
END;
$$;


-- 5. AUTHORITATIVE GENERATE / RECONCILE DAILY MISSIONS (PDF 30-DAY PROGRESSION)
-- Progression Invariants:
-- 1. Exactly 4 predefined missions per challenge day totaling exactly 100 XP.
-- 2. User stays on current_day until all 4 missions are completed.
-- 3. Incomplete days carry forward without advancing current_day or skipping days.
-- 4. When all 4 missions are completed, next eligible daily activation (next local day) advances day by 1.
-- 5. Day 30 completion marks cycle completed and begins fresh cycle at Day 1 on next eligible day.
DROP FUNCTION IF EXISTS public.generate_daily_missions(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.generate_daily_missions(
    p_user_id UUID,
    p_experience_level TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_profile_tz TEXT;
    v_today DATE;
    v_state public.user_challenge_state%ROWTYPE;
    v_tier TEXT;
    v_completed_count INT;
    v_total_system_count INT;
    v_last_completed_date DATE;
    v_rec RECORD;
    v_generated_count INT := 0;
    v_should_advance BOOLEAN := false;
BEGIN
    -- Resolve user timezone
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    v_today := (now() AT TIME ZONE v_profile_tz)::DATE;

    -- Ensure challenge state exists and take exclusive row lock
    PERFORM public.get_or_create_user_challenge_state(p_user_id, p_experience_level);

    SELECT * INTO v_state 
    FROM public.user_challenge_state 
    WHERE user_id = p_user_id 
    FOR UPDATE;

    IF v_state.user_id IS NULL THEN
        RETURN jsonb_build_object('success', false, 'error', 'Failed to retrieve challenge state');
    END IF;

    v_tier := v_state.tier;

    -- Count active system missions for the user's current cycle & day
    SELECT 
        COUNT(*),
        COUNT(*) FILTER (WHERE is_completed = true)
    INTO v_total_system_count, v_completed_count
    FROM public.user_missions
    WHERE user_id = p_user_id
      AND mission_type = 'system'
      AND (metadata->>'day')::int = v_state.current_day
      AND (metadata->>'cycle')::int = v_state.current_cycle;

    -- Case 1: All 4 missions for the current day have been completed
    IF v_total_system_count = 4 AND v_completed_count = 4 THEN
        IF v_state.day_status != 'completed' THEN
            UPDATE public.user_challenge_state
            SET day_status = 'completed',
                last_completed_at = COALESCE(last_completed_at, now()),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        END IF;

        IF v_state.last_completed_at IS NOT NULL THEN
            v_last_completed_date := (v_state.last_completed_at AT TIME ZONE v_profile_tz)::DATE;
        ELSE
            v_last_completed_date := v_today;
        END IF;

        -- Has a new local calendar day started since completion?
        IF v_today > v_last_completed_date THEN
            v_should_advance := true;
        ELSE
            -- Still on the same calendar day: day is finished, reward cap met
            RETURN jsonb_build_object(
                'success', true,
                'status', 'day_already_completed',
                'current_day', v_state.current_day,
                'current_cycle', v_state.current_cycle,
                'tier', v_tier,
                'message', 'All missions for today completed. Next day activates at local midnight.'
            );
        END IF;
    END IF;

    -- Advance to next challenge day if eligible
    IF v_should_advance THEN
        IF v_state.current_day < 30 THEN
            UPDATE public.user_challenge_state
            SET current_day = current_day + 1,
                day_status = 'in_progress',
                current_day_started_at = now(),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        ELSE
            -- Day 30 completed: cycle completion
            UPDATE public.user_challenge_state
            SET current_cycle = current_cycle + 1,
                current_day = 1,
                day_status = 'in_progress',
                cycle_completed_at = now(),
                cycle_started_at = now(),
                current_day_started_at = now(),
                updated_at = now()
            WHERE user_id = p_user_id
            RETURNING * INTO v_state;
        END IF;

        -- Expire/archive old active system missions from previous days
        UPDATE public.user_missions
        SET expires_at = now()
        WHERE user_id = p_user_id
          AND mission_type = 'system'
          AND (metadata->>'day')::int != v_state.current_day;

        v_total_system_count := 0;
    END IF;

    -- Case 2: Incomplete day carrying forward
    -- If missions already exist for current day, do not recreate or reset progress
    IF v_total_system_count >= 4 THEN
        RETURN jsonb_build_object(
            'success', true,
            'status', 'active',
            'current_day', v_state.current_day,
            'current_cycle', v_state.current_cycle,
            'tier', v_tier,
            'completed_count', v_completed_count,
            'remaining_count', 4 - v_completed_count
        );
    END IF;

    -- Case 3: Need to generate missions for current_day from catalog
    FOR v_rec IN 
        SELECT * 
        FROM public.challenge_mission_catalog
        WHERE tier = v_tier AND day_number = v_state.current_day
        ORDER BY sort_order ASC
    LOOP
        -- Idempotent insert: only insert if not already present
        IF NOT EXISTS (
            SELECT 1 FROM public.user_missions
            WHERE user_id = p_user_id
              AND mission_type = 'system'
              AND (metadata->>'day')::int = v_state.current_day
              AND (metadata->>'cycle')::int = v_state.current_cycle
              AND category = v_rec.category
        ) THEN
            INSERT INTO public.user_missions (
                user_id,
                title,
                description,
                category,
                mission_type,
                difficulty,
                rarity,
                xp_reward,
                coin_reward,
                required_count,
                current_progress,
                is_completed,
                is_claimed,
                expires_at,
                metadata,
                created_at,
                updated_at
            ) VALUES (
                p_user_id,
                v_rec.title,
                v_rec.description,
                v_rec.category,
                'system',
                CASE v_tier 
                    WHEN 'beginner' THEN 'Easy' 
                    WHEN 'intermediate' THEN 'Normal' 
                    ELSE 'Hard' 
                END,
                'common',
                v_rec.xp_reward,
                v_rec.coin_reward,
                1,
                0,
                false,
                false,
                ((v_today + INTERVAL '30 days')::TIMESTAMP AT TIME ZONE v_profile_tz),
                jsonb_build_object(
                    'tier', v_tier,
                    'day', v_state.current_day,
                    'cycle', v_state.current_cycle,
                    'is_checkpoint', v_rec.is_checkpoint,
                    'category_label', v_rec.category_label,
                    'catalog_id', v_rec.id
                ),
                now(),
                now()
            );
            v_generated_count := v_generated_count + 1;
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'status', 'generated',
        'current_day', v_state.current_day,
        'current_cycle', v_state.current_cycle,
        'tier', v_tier,
        'generated_missions', v_generated_count
    );
END;
$$;


-- 6. AUTHORITATIVE SAFE TIER CHANGE RPC
-- Changing selected tier preserves all history and existing XP.
-- If today has no completed missions, refreshes active uncompleted missions to new tier.
-- If today already has completed missions, schedules new tier starting tomorrow.
CREATE OR REPLACE FUNCTION public.change_challenge_tier(
    p_user_id UUID,
    p_new_tier TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_clean_tier TEXT := lower(p_new_tier);
    v_state public.user_challenge_state%ROWTYPE;
    v_completed_today_count INT;
    v_rec RECORD;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
        RAISE EXCEPTION 'Unauthorized tier change request';
    END IF;

    IF v_clean_tier = 'advanced' THEN
        v_clean_tier := 'experienced';
    END IF;

    IF v_clean_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid tier: ' || p_new_tier);
    END IF;

    SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id FOR UPDATE;

    IF v_state.user_id IS NULL THEN
        PERFORM public.get_or_create_user_challenge_state(p_user_id, v_clean_tier);
        SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id;
    END IF;

    IF v_state.tier = v_clean_tier THEN
        RETURN jsonb_build_object('success', true, 'message', 'Tier already active', 'tier', v_clean_tier);
    END IF;

    -- Check if user has already completed missions for the current day
    SELECT COUNT(*) INTO v_completed_today_count
    FROM public.user_missions
    WHERE user_id = p_user_id
      AND mission_type = 'system'
      AND (metadata->>'day')::int = v_state.current_day
      AND (metadata->>'cycle')::int = v_state.current_cycle
      AND is_completed = true;

    -- Update profile and state tier
    UPDATE public.profiles SET fitness_experience = v_clean_tier, updated_at = now() WHERE id = p_user_id;
    UPDATE public.user_challenge_state SET tier = v_clean_tier, updated_at = now() WHERE user_id = p_user_id;

    -- If no missions completed yet today, replace uncompleted missions with new tier's missions
    IF v_completed_today_count = 0 THEN
        DELETE FROM public.user_missions
        WHERE user_id = p_user_id
          AND mission_type = 'system'
          AND (metadata->>'day')::int = v_state.current_day
          AND (metadata->>'cycle')::int = v_state.current_cycle;

        PERFORM public.generate_daily_missions(p_user_id, v_clean_tier);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'old_tier', v_state.tier,
        'new_tier', v_clean_tier,
        'current_day', v_state.current_day,
        'replaced_immediately', (v_completed_today_count = 0)
    );
END;
$$;


-- 7. UPDATE complete_mission TO RECORD CHALLENGE PROGRESSION AND COMPLETE DAY
CREATE OR REPLACE FUNCTION public.complete_mission(
    p_user_id uuid, 
    p_mission_id uuid, 
    p_proof_type text DEFAULT NULL::text, 
    p_proof_url text DEFAULT NULL::text, 
    p_proof_text text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_mission public.user_missions%ROWTYPE;
    v_progression public.user_progression%ROWTYPE;
    v_state public.user_challenge_state%ROWTYPE;
    v_streak_result JSONB;
    v_mission_result JSONB;
    v_unlocked_achievements JSON := '[]'::json;
    v_streak INT;
    v_is_new_day BOOLEAN;
    v_extracted_reps INT;
    v_profile_tz TEXT;
    v_daily_date DATE;
    v_occurrence_key TEXT;
    v_source TEXT;
    v_all_day_completed BOOLEAN := false;
    v_completed_day_count INT;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN 
        RAISE EXCEPTION 'Unauthorized: Caller cannot complete mission for another user'; 
    END IF;

    -- Resolve user timezone and daily date
    SELECT COALESCE(timezone, 'UTC') INTO v_profile_tz FROM public.profiles WHERE id = p_user_id;
    IF v_profile_tz IS NULL OR v_profile_tz = '' THEN v_profile_tz := 'UTC'; END IF;
    v_daily_date := (now() AT TIME ZONE v_profile_tz)::DATE;

    -- Lock mission row
    SELECT * INTO v_mission
    FROM public.user_missions
    WHERE id = p_mission_id AND user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Mission not found');
    END IF;

    IF v_mission.is_completed THEN
        RETURN jsonb_build_object('success', true, 'message', 'Already completed', 'already_processed', true);
    END IF;

    -- Mark mission completed
    UPDATE public.user_missions
    SET is_completed = true,
        current_progress = required_count,
        updated_at = now()
    WHERE id = p_mission_id;

    -- Store proof if provided
    IF p_proof_type IS NOT NULL THEN
        INSERT INTO public.mission_proofs (user_id, mission_id, proof_type, proof_url, proof_text)
        VALUES (p_user_id, p_mission_id, p_proof_type, p_proof_url, p_proof_text);
    END IF;

    -- Extract reps for fitness stats
    v_extracted_reps := COALESCE((substring(v_mission.title from '([0-9]+)'))::integer, v_mission.required_count);
    IF v_extracted_reps IS NULL OR v_extracted_reps <= 0 THEN
        v_extracted_reps := v_mission.required_count;
    END IF;

    -- Update stats
    INSERT INTO public.user_stats (user_id) VALUES (p_user_id) ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.user_stats
    SET total_workouts = total_workouts + 1,
        total_pushups = total_pushups + (CASE WHEN v_mission.title ILIKE '%push%up%' OR v_mission.title ILIKE '%pushup%' THEN v_extracted_reps ELSE 0 END),
        total_squats = total_squats + (CASE WHEN v_mission.title ILIKE '%squat%' THEN v_extracted_reps ELSE 0 END),
        total_running_distance = total_running_distance + (CASE WHEN v_mission.title ILIKE '%run%' THEN v_extracted_reps ELSE 0 END),
        total_water_intake = total_water_intake + (CASE WHEN v_mission.title ILIKE '%water%' THEN v_extracted_reps ELSE 0 END),
        total_cardio_sessions = total_cardio_sessions + (CASE WHEN v_mission.category = 'CARDIO' THEN 1 ELSE 0 END),
        total_stretch_sessions = total_stretch_sessions + (CASE WHEN v_mission.category IN ('MOBILITY', 'MINDFULNESS') OR v_mission.title ILIKE '%stretch%' THEN 1 ELSE 0 END),
        total_sleep_days = total_sleep_days + (CASE WHEN v_mission.category IN ('RECOVERY', 'MINDFULNESS') OR v_mission.title ILIKE '%sleep%' THEN 1 ELSE 0 END)
    WHERE user_id = p_user_id;

    -- Update daily progress score
    PERFORM public.add_daily_progress(p_user_id, 10);

    -- Record daily activity for streak
    v_streak_result := public.record_daily_activity(p_user_id);
    v_streak := (v_streak_result->>'current_streak')::int;
    v_is_new_day := (v_streak_result->>'is_new_day')::boolean;

    -- Determine source and occurrence_key
    IF v_mission.mission_type = 'personal' THEN
        v_source := 'personal_task';
        v_occurrence_key := 'task_' || p_mission_id::text;
    ELSE
        v_source := 'daily_challenge';
        v_occurrence_key := 'challenge_' || p_mission_id::text || '_' || v_daily_date::text;
    END IF;

    -- Grant XP authoritatively with dual caps
    v_mission_result := public.grant_xp(
        p_user_id, 
        v_mission.xp_reward, 
        'xp', 
        v_source, 
        p_mission_id, 
        v_occurrence_key,
        v_mission.title,
        COALESCE(v_mission.coin_reward, 5),
        0
    );

    -- Append rich metadata to the newly created rewards_history ledger entry
    UPDATE public.rewards_history
    SET metadata = jsonb_build_object(
        'tier', v_mission.metadata->>'tier',
        'challenge_day', (v_mission.metadata->>'day')::int,
        'cycle', (v_mission.metadata->>'cycle')::int,
        'category', v_mission.category,
        'is_checkpoint', (v_mission.metadata->>'is_checkpoint')::boolean
    )
    WHERE user_id = p_user_id AND occurrence_key = v_occurrence_key;

    -- Evaluate whether all 4 daily challenge missions for the day are completed
    IF v_mission.mission_type = 'system' THEN
        SELECT * INTO v_state FROM public.user_challenge_state WHERE user_id = p_user_id FOR UPDATE;

        IF v_state.user_id IS NOT NULL THEN
            SELECT COUNT(*) INTO v_completed_day_count
            FROM public.user_missions
            WHERE user_id = p_user_id
              AND mission_type = 'system'
              AND (metadata->>'day')::int = v_state.current_day
              AND (metadata->>'cycle')::int = v_state.current_cycle
              AND is_completed = true;

            IF v_completed_day_count >= 4 THEN
                v_all_day_completed := true;
                UPDATE public.user_challenge_state
                SET day_status = 'completed',
                    last_completed_at = now(),
                    updated_at = now()
                WHERE user_id = p_user_id;
            END IF;
        END IF;
    END IF;

    -- Evaluate achievements
    SELECT COALESCE(json_agg(row_to_json(ach)), '[]'::json) INTO v_unlocked_achievements
    FROM public.evaluate_achievements(p_user_id) ach;

    -- Fetch final user progression
    SELECT * INTO v_progression FROM public.user_progression WHERE id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'base_xp_awarded', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'requested_xp', COALESCE((v_mission_result->>'requested_xp')::int, 0),
        'base_coins_awarded', COALESCE((v_mission_result->>'coins_granted')::int, 0),
        'streak_data', v_streak_result,
        'streak_awarded', false,
        'unlocked_achievements', v_unlocked_achievements,
        'total_xp_gained', COALESCE((v_mission_result->>'xp_granted')::int, 0),
        'total_coins_gained', COALESCE((v_mission_result->>'coins_granted')::int, 0),
        'total_gems_gained', 0,
        'leveled_up', COALESCE((v_mission_result->>'leveled_up')::boolean, false),
        'new_level', COALESCE((v_mission_result->>'current_level')::int, v_progression.current_level),
        'total_xp', v_progression.total_xp,
        'current_coins', v_progression.coins,
        'current_gems', v_progression.gems,
        'daily_xp_awarded', COALESCE((v_mission_result->>'daily_xp_awarded')::int, 0),
        'capped', COALESCE((v_mission_result->>'capped')::boolean, false),
        'day_completed', v_all_day_completed
    );
END;
$$;


-- 8. HOOK INTO complete_onboarding TO INITIALIZE DAY 1 MISSIONS AUTOMATICALLY
-- Whenever onboarding is completed, initialize Day 1 challenge state and missions
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text,
    p_display_name text,
    p_fitness_goal text,
    p_fitness_experience text,
    p_training_location text,
    p_available_daily_time integer,
    p_gender text,
    p_skill_ids uuid[],
    p_selected_goals text[] DEFAULT NULL::text[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
    v_user_id uuid;
    v_clean_username text;
    v_clean_display_name text;
    v_final_selected_goals text[];
    v_primary_fitness_goal text;
    v_goal text;
    v_skill_id uuid;
    v_existing_skill_count integer;
    v_mapped_tier text;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    v_clean_username := lower(trim(p_username));
    IF length(v_clean_username) < 3 OR length(v_clean_username) > 30 THEN
        RAISE EXCEPTION 'Username must be between 3 and 30 characters';
    END IF;

    IF v_clean_username !~ '^[a-z0-9_]+$' THEN
        RAISE EXCEPTION 'Username can only contain alphanumeric characters and underscores';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE lower(username) = v_clean_username AND id != v_user_id
    ) THEN
        RAISE EXCEPTION 'Username is already taken';
    END IF;

    -- Validate fitness attributes and multi-goals
    IF p_selected_goals IS NOT NULL AND array_length(p_selected_goals, 1) > 0 THEN
        IF array_length(p_selected_goals, 1) < 2 OR array_length(p_selected_goals, 1) > 3 THEN
            RAISE EXCEPTION 'Must select between 2 and 3 goals';
        END IF;

        FOREACH v_goal IN ARRAY p_selected_goals
        LOOP
            IF v_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
                RAISE EXCEPTION 'Invalid goal selection: %', v_goal;
            END IF;
        END LOOP;

        v_final_selected_goals := p_selected_goals;

        SELECT g INTO v_primary_fitness_goal
        FROM unnest(p_selected_goals) AS g
        WHERE g IN ('weight_loss', 'muscle_gain', 'general_fitness')
        LIMIT 1;

        IF v_primary_fitness_goal IS NULL THEN
            v_primary_fitness_goal := 'general_fitness';
        END IF;
    ELSE
        IF p_fitness_goal NOT IN ('weight_loss', 'muscle_gain', 'general_fitness', 'deep_work') THEN
            RAISE EXCEPTION 'Invalid fitness goal: %', p_fitness_goal;
        END IF;
        v_final_selected_goals := ARRAY[p_fitness_goal];
        v_primary_fitness_goal := CASE WHEN p_fitness_goal = 'deep_work' THEN 'general_fitness' ELSE p_fitness_goal END;
    END IF;

    v_mapped_tier := lower(p_fitness_experience);
    IF v_mapped_tier = 'advanced' THEN v_mapped_tier := 'experienced'; END IF;

    IF v_mapped_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
        RAISE EXCEPTION 'Invalid fitness experience: %', p_fitness_experience;
    END IF;

    IF p_training_location NOT IN ('home', 'gym', 'both') THEN
        RAISE EXCEPTION 'Invalid training location: %', p_training_location;
    END IF;

    IF p_available_daily_time NOT IN (15, 30, 45, 60) THEN
        RAISE EXCEPTION 'Invalid available daily time: %', p_available_daily_time;
    END IF;

    IF p_gender NOT IN ('male', 'female') THEN
        RAISE EXCEPTION 'Invalid gender selection: %', p_gender;
    END IF;

    -- Validate skills (max 5)
    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 5 THEN
        RAISE EXCEPTION 'Cannot select more than 5 initial skills';
    END IF;

    IF p_skill_ids IS NOT NULL AND array_length(p_skill_ids, 1) > 0 THEN
        SELECT COUNT(*) INTO v_existing_skill_count
        FROM public.skills
        WHERE id = ANY(p_skill_ids);

        IF v_existing_skill_count != array_length(p_skill_ids, 1) THEN
            RAISE EXCEPTION 'One or more selected skills do not exist';
        END IF;
    END IF;

    v_clean_display_name := COALESCE(NULLIF(trim(p_display_name), ''), v_clean_username);

    -- 1. Atomically Update Profile
    INSERT INTO public.profiles (
        id, 
        username, 
        display_name, 
        fitness_goal,
        selected_goals,
        fitness_experience, 
        training_location, 
        available_daily_time, 
        onboarding_status, 
        onboarding_completed_at, 
        updated_at
    )
    VALUES (
        v_user_id, 
        v_clean_username, 
        v_clean_display_name, 
        v_primary_fitness_goal,
        v_final_selected_goals,
        v_mapped_tier, 
        p_training_location, 
        p_available_daily_time, 
        'COMPLETED', 
        now(), 
        now()
    )
    ON CONFLICT (id) DO UPDATE
    SET username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        fitness_goal = EXCLUDED.fitness_goal,
        selected_goals = EXCLUDED.selected_goals,
        fitness_experience = EXCLUDED.fitness_experience,
        training_location = EXCLUDED.training_location,
        available_daily_time = EXCLUDED.available_daily_time,
        onboarding_status = 'COMPLETED',
        onboarding_completed_at = COALESCE(public.profiles.onboarding_completed_at, now()),
        updated_at = now();

    -- 2. Atomically Update Avatar Config
    INSERT INTO public.avatar_configs (id, base_model, updated_at)
    VALUES (v_user_id, p_gender, now())
    ON CONFLICT (id) DO UPDATE
    SET base_model = EXCLUDED.base_model,
        updated_at = now();

    -- 3. Atomically Insert Selected Skills
    IF p_skill_ids IS NOT NULL THEN
        FOREACH v_skill_id IN ARRAY p_skill_ids
        LOOP
            INSERT INTO public.user_skills (user_id, skill_id, current_xp, current_level, started_at, last_activity_at)
            VALUES (v_user_id, v_skill_id, 0, 1, now(), now())
            ON CONFLICT DO NOTHING;
        END LOOP;
    END IF;

    -- 4. Automatically initialize user challenge state at Day 1 and generate 4 Day 1 missions
    PERFORM public.get_or_create_user_challenge_state(v_user_id, v_mapped_tier);
    PERFORM public.generate_daily_missions(v_user_id, v_mapped_tier);

    RETURN jsonb_build_object(
        'success', true,
        'message', 'Onboarding completed successfully and Day 1 challenge initialized',
        'username', v_clean_username,
        'onboarding_status', 'COMPLETED',
        'tier', v_mapped_tier
    );
END;
$$;

-- 8b. Overloaded 8-argument wrapper for complete_onboarding (backwards compatibility)
CREATE OR REPLACE FUNCTION public.complete_onboarding(
    p_username text,
    p_display_name text,
    p_fitness_goal text,
    p_fitness_experience text,
    p_training_location text,
    p_available_daily_time integer,
    p_gender text,
    p_skill_ids uuid[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    RETURN public.complete_onboarding(
        p_username,
        p_display_name,
        p_fitness_goal,
        p_fitness_experience,
        p_training_location,
        p_available_daily_time,
        p_gender,
        p_skill_ids,
        NULL::text[]
    );
END;
$$;


-- 9. SAFE ACCOUNT DELETION TRIGGER (CASCADE CLEANUP)
-- Ensures zero orphaned records in user_challenge_state or user_missions when an auth user is deleted
CREATE OR REPLACE FUNCTION public.handle_auth_user_deleted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
    DELETE FROM public.user_challenge_state WHERE user_id = OLD.id;
    DELETE FROM public.user_missions WHERE user_id = OLD.id;
    DELETE FROM public.user_milestone_rewards WHERE user_id = OLD.id;
    DELETE FROM public.user_achievements WHERE user_id = OLD.id;
    DELETE FROM public.user_inventory WHERE user_id = OLD.id;
    DELETE FROM public.rewards_history WHERE user_id = OLD.id;
    DELETE FROM public.user_stats WHERE user_id = OLD.id;
    DELETE FROM public.user_progression WHERE id = OLD.id;
    DELETE FROM public.avatar_configs WHERE id = OLD.id;
    DELETE FROM public.system_user_state WHERE user_id = OLD.id;
    DELETE FROM public.profiles WHERE id = OLD.id;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_deleted ON auth.users;
CREATE TRIGGER on_auth_user_deleted
BEFORE DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_deleted();


-- 10. SAFE ONE-TIME IDEMPOTENT BACKFILL: TRANSITION ALL EXISTING USERS TO DAY 1
DO $$
DECLARE
    v_user RECORD;
    v_tier TEXT;
BEGIN
    FOR v_user IN 
        SELECT p.id, p.username, p.fitness_experience, p.onboarding_status
        FROM public.profiles p
    LOOP
        -- Determine tier safely
        v_tier := lower(COALESCE(v_user.fitness_experience, 'beginner'));
        IF v_tier = 'advanced' THEN v_tier := 'experienced'; END IF;
        IF v_tier NOT IN ('beginner', 'intermediate', 'experienced') THEN
            v_tier := 'beginner';
        END IF;

        -- Initialize challenge state at Cycle 1, Day 1
        INSERT INTO public.user_challenge_state (
            user_id, tier, current_cycle, current_day, day_status, current_day_started_at, cycle_started_at, created_at, updated_at
        ) VALUES (
            v_user.id, v_tier, 1, 1, 'in_progress', now(), now(), now(), now()
        )
        ON CONFLICT (user_id) DO UPDATE
        SET tier = EXCLUDED.tier,
            current_cycle = 1,
            current_day = 1,
            day_status = 'in_progress',
            updated_at = now();

        -- Archive/expire active legacy system missions
        UPDATE public.user_missions
        SET expires_at = now()
        WHERE user_id = v_user.id
          AND mission_type = 'system'
          AND (metadata->>'day') IS NULL;

        -- Only generate Day 1 missions if onboarding is completed
        IF v_user.onboarding_status = 'completed' OR v_user.onboarding_status = 'COMPLETED' THEN
            PERFORM public.generate_daily_missions(v_user.id, v_tier);
        END IF;
    END LOOP;
END;
$$;

-- Grant execute permissions to standard roles
GRANT EXECUTE ON FUNCTION public.get_or_create_user_challenge_state(UUID, TEXT) TO authenticated, service_role, anon;
GRANT EXECUTE ON FUNCTION public.generate_daily_missions(UUID, TEXT) TO authenticated, service_role, anon;
GRANT EXECUTE ON FUNCTION public.change_challenge_tier(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_mission(uuid, uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[], text[]) TO authenticated, service_role, supabase_auth_admin;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(text, text, text, text, text, integer, text, uuid[]) TO authenticated, service_role, supabase_auth_admin;
