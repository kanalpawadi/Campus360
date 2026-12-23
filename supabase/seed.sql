-- =====================================================================
-- Campus 360 — first-time setup data
-- Run AFTER schema.sql, in the Supabase SQL Editor.
-- =====================================================================

-- 1) Sample classes (edit to match your college)
insert into public.classes (name, department) values
  ('FY-CSE-A', 'Computer Science'),
  ('SY-CSE-A', 'Computer Science'),
  ('TY-CSE-A', 'Computer Science'),
  ('TY-ENTC-A', 'Electronics & Telecom'),
  ('TY-MECH-A', 'Mechanical')
on conflict (name) do nothing;

-- 2) Make yourself the first ADMIN.
--    First create your user in: Authentication → Users → Add user
--    (tick "Auto Confirm User"), then put that email below and run:
--
-- update public.profiles
--    set role = 'admin', full_name = 'Campus Admin'
--  where id = (select id from auth.users where email = 'admin@yourcollege.edu');
--
--    After that, log in to the web app as admin and create the
--    Principal and CR accounts from the Admin page.
