-- Insert Categories
INSERT INTO public.skill_categories (id, name, description) VALUES
('a0000000-0000-0000-0000-000000000001', 'Cardio', 'Endurance and cardiovascular health'),
('a0000000-0000-0000-0000-000000000002', 'Strength', 'Muscle building and power'),
('a0000000-0000-0000-0000-000000000003', 'Flexibility', 'Mobility and recovery'),
('a0000000-0000-0000-0000-000000000004', 'Combat', 'Martial arts and combat sports')
ON CONFLICT (id) DO NOTHING;

-- Insert Skills
INSERT INTO public.skills (id, category_id, name, description, is_system, created_by) VALUES
('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'Running', 'Cardio, stamina, and pacing', true, null),
('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'Cycling', 'Lower body endurance and stamina', true, null),
('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'Swimming', 'Full body endurance and breath work', true, null),
('b0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000002', 'Weightlifting', 'Raw strength and hypertrophy', true, null),
('b0000000-0000-0000-0000-000000000005', 'a0000000-0000-0000-0000-000000000002', 'Calisthenics', 'Bodyweight mastery and control', true, null),
('b0000000-0000-0000-0000-000000000006', 'a0000000-0000-0000-0000-000000000003', 'Yoga', 'Flexibility, mobility, and balance', true, null),
('b0000000-0000-0000-0000-000000000007', 'a0000000-0000-0000-0000-000000000003', 'Stretching', 'Recovery and injury prevention', true, null),
('b0000000-0000-0000-0000-000000000008', 'a0000000-0000-0000-0000-000000000004', 'Martial Arts', 'Combat technique, speed, and agility', true, null),
('b0000000-0000-0000-0000-000000000009', 'a0000000-0000-0000-0000-000000000001', 'Hiking', 'Outdoor endurance and mental strength', true, null),
('b0000000-0000-0000-0000-000000000010', 'a0000000-0000-0000-0000-000000000004', 'Boxing', 'Power, reflexes, and conditioning', true, null)
ON CONFLICT (id) DO NOTHING;
