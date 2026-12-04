-- supabase/migrations/20260919000000_seed_starter_skill_categories.sql
-- Seeds realistic starter categories and skills for Onboarding Step 5:
-- Fitness, Mind, Learning, Lifestyle

-- 1. Insert new starter categories
INSERT INTO public.skill_categories (id, name, description)
VALUES
  ('c1000000-0000-0000-0000-000000000001', 'Fitness', 'Physical strength, endurance, mobility, and cardiovascular health'),
  ('c1000000-0000-0000-0000-000000000002', 'Mind', 'Mental resilience, mindfulness, focus, and restorative habits'),
  ('c1000000-0000-0000-0000-000000000003', 'Learning', 'Technical mastery, intellect, analytical problem solving, and communication'),
  ('c1000000-0000-0000-0000-000000000004', 'Lifestyle', 'Daily habits, hydration, nutrition, and personal discipline')
ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description;

-- 2. Reassign any existing skills from old categories to Fitness
UPDATE public.skills
SET category_id = (SELECT id FROM public.skill_categories WHERE name = 'Fitness')
WHERE category_id IN (SELECT id FROM public.skill_categories WHERE name IN ('Cardio', 'Strength', 'Flexibility', 'Combat'));

-- 3. Clean up old empty categories
DELETE FROM public.skill_categories
WHERE name IN ('Cardio', 'Strength', 'Flexibility', 'Combat');

-- 4. Seed Fitness Skills
INSERT INTO public.skills (name, category_id, description, is_system, created_by)
VALUES
  ('Strength', (SELECT id FROM public.skill_categories WHERE name = 'Fitness'), 'Raw strength, resistance training, and progressive overload', true, null),
  ('Running', (SELECT id FROM public.skill_categories WHERE name = 'Fitness'), 'Cardio, stamina, and pacing', true, null),
  ('Mobility', (SELECT id FROM public.skill_categories WHERE name = 'Fitness'), 'Joint health, functional range of motion, and dynamic movement', true, null),
  ('Cardio', (SELECT id FROM public.skill_categories WHERE name = 'Fitness'), 'Aerobic endurance, stamina, and cardiovascular conditioning', true, null),
  ('Flexibility', (SELECT id FROM public.skill_categories WHERE name = 'Fitness'), 'Deep stretching, injury prevention, and muscle recovery', true, null)
ON CONFLICT (name, COALESCE(created_by, '00000000-0000-0000-0000-000000000000'::uuid))
DO UPDATE SET category_id = EXCLUDED.category_id, description = EXCLUDED.description;

-- 5. Seed Mind Skills
INSERT INTO public.skills (name, category_id, description, is_system, created_by)
VALUES
  ('Meditation', (SELECT id FROM public.skill_categories WHERE name = 'Mind'), 'Mindfulness, breath control, and inner presence', true, null),
  ('Reading', (SELECT id FROM public.skill_categories WHERE name = 'Mind'), 'Continuous learning, book study, and deep comprehension', true, null),
  ('Focus', (SELECT id FROM public.skill_categories WHERE name = 'Mind'), 'Deep work, attention retention, and distraction elimination', true, null),
  ('Journaling', (SELECT id FROM public.skill_categories WHERE name = 'Mind'), 'Self-reflection, emotional clarity, and intention setting', true, null),
  ('Sleep', (SELECT id FROM public.skill_categories WHERE name = 'Mind'), 'Restorative recovery, sleep hygiene, and circadian balance', true, null)
ON CONFLICT (name, COALESCE(created_by, '00000000-0000-0000-0000-000000000000'::uuid))
DO UPDATE SET category_id = EXCLUDED.category_id, description = EXCLUDED.description;

-- 6. Seed Learning Skills
INSERT INTO public.skills (name, category_id, description, is_system, created_by)
VALUES
  ('Programming', (SELECT id FROM public.skill_categories WHERE name = 'Learning'), 'Software engineering, architecture, and coding mastery', true, null),
  ('DSA', (SELECT id FROM public.skill_categories WHERE name = 'Learning'), 'Data structures, algorithms, and competitive problem solving', true, null),
  ('AI/ML', (SELECT id FROM public.skill_categories WHERE name = 'Learning'), 'Machine learning, AI concepts, and prompt engineering', true, null),
  ('Mathematics', (SELECT id FROM public.skill_categories WHERE name = 'Learning'), 'Analytical reasoning, mental math, and quantitative fluency', true, null),
  ('Communication', (SELECT id FROM public.skill_categories WHERE name = 'Learning'), 'Articulate speaking, active listening, and written clarity', true, null)
ON CONFLICT (name, COALESCE(created_by, '00000000-0000-0000-0000-000000000000'::uuid))
DO UPDATE SET category_id = EXCLUDED.category_id, description = EXCLUDED.description;

-- 7. Seed Lifestyle Skills
INSERT INTO public.skills (name, category_id, description, is_system, created_by)
VALUES
  ('Hydration', (SELECT id FROM public.skill_categories WHERE name = 'Lifestyle'), 'Optimal daily water intake and fluid balance', true, null),
  ('Nutrition', (SELECT id FROM public.skill_categories WHERE name = 'Lifestyle'), 'Whole foods, balanced macronutrients, and clean fuel', true, null),
  ('Discipline', (SELECT id FROM public.skill_categories WHERE name = 'Lifestyle'), 'Executing daily standards regardless of mood or motivation', true, null),
  ('Productivity', (SELECT id FROM public.skill_categories WHERE name = 'Lifestyle'), 'Time management, priority execution, and avoiding procrastination', true, null),
  ('Consistency', (SELECT id FROM public.skill_categories WHERE name = 'Lifestyle'), 'Showing up every day to compound long-term wins', true, null)
ON CONFLICT (name, COALESCE(created_by, '00000000-0000-0000-0000-000000000000'::uuid))
DO UPDATE SET category_id = EXCLUDED.category_id, description = EXCLUDED.description;
