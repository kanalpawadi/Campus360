-- =====================================================================
-- Campus 360 — Supabase database schema
-- Run this whole file once in: Supabase Dashboard → SQL Editor → New query
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------------------------------------------------
do $$ begin
  create type public.user_role      as enum ('cr', 'principal', 'admin');
  create type public.issue_category as enum ('electrical', 'technical', 'teacher_absent', 'cleanliness', 'furniture', 'other');
  create type public.issue_priority as enum ('normal', 'urgent');
  create type public.issue_status   as enum ('sent', 'seen', 'in_progress', 'resolved');
exception when duplicate_object then null;
end $$;

-- ---------- Tables ---------------------------------------------------
create table if not exists public.classes (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,           -- e.g. "TY-CSE-A"
  department  text,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text,
  role        public.user_role not null default 'cr',
  class_id    uuid references public.classes (id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;

create table if not exists public.issues (
  id           uuid primary key default gen_random_uuid(),
  class_id     uuid not null references public.classes (id) on delete cascade,
  created_by   uuid not null references public.profiles (id) on delete cascade,
  category     public.issue_category not null,
  location     text not null,
  priority     public.issue_priority not null default 'normal',
  description  text not null check (char_length(description) between 3 and 500),
  photo_url    text,
  status       public.issue_status not null default 'sent',
  remark       text,
  created_at   timestamptz not null default now(),
  seen_at      timestamptz,
  resolved_at  timestamptz,
  updated_at   timestamptz not null default now()
);

create index if not exists issues_status_idx  on public.issues (status, created_at desc);
create index if not exists issues_class_idx   on public.issues (class_id, created_at desc);

create table if not exists public.devices (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  token_hash    text not null unique,         -- sha256 of the device token (token itself is never stored)
  last_seen_at  timestamptz,
  created_at    timestamptz not null default now()
);

-- ---------- Helper functions (used by RLS) ---------------------------
create or replace function public.my_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.my_class()
returns uuid
language sql stable security definer set search_path = public
as $$ select class_id from public.profiles where id = auth.uid() $$;

-- ---------- Triggers -------------------------------------------------
-- New auth user → profile row. Role is ALWAYS 'cr' here; only an admin can promote.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep seen_at / resolved_at / updated_at in sync with status.
create or replace function public.issues_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if new.status <> 'sent' and new.seen_at is null then
    new.seen_at := now();
  end if;
  if new.status = 'resolved' and new.resolved_at is null then
    new.resolved_at := now();
  elsif new.status <> 'resolved' then
    new.resolved_at := null;
  end if;
  return new;
end $$;

drop trigger if exists issues_touch on public.issues;
create trigger issues_touch
  before update on public.issues
  for each row execute function public.issues_touch();

-- ---------- Row Level Security ---------------------------------------
alter table public.classes  enable row level security;
alter table public.profiles enable row level security;
alter table public.issues   enable row level security;
alter table public.devices  enable row level security;

-- classes: everyone signed in can read; only admin can change
drop policy if exists classes_read  on public.classes;
drop policy if exists classes_admin on public.classes;
create policy classes_read  on public.classes for select to authenticated using (true);
create policy classes_admin on public.classes for all    to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- profiles: you see yourself; principal/admin see everyone; only admin edits
drop policy if exists profiles_read  on public.profiles;
drop policy if exists profiles_admin on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.my_role() in ('principal', 'admin'));
create policy profiles_admin on public.profiles for update to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- issues
drop policy if exists issues_read          on public.issues;
drop policy if exists issues_cr_insert     on public.issues;
drop policy if exists issues_staff_update  on public.issues;
drop policy if exists issues_admin_delete  on public.issues;

-- CR sees issues of their own class; principal/admin see all
create policy issues_read on public.issues for select to authenticated
  using (
    public.my_role() in ('principal', 'admin')
    or (public.my_role() = 'cr' and class_id = public.my_class())
  );

-- CR can only create a fresh issue, for their own class, as themselves
create policy issues_cr_insert on public.issues for insert to authenticated
  with check (
    public.my_role() = 'cr'
    and created_by = auth.uid()
    and class_id   = public.my_class()
    and status     = 'sent'
  );

-- Only principal/admin change status / remark
create policy issues_staff_update on public.issues for update to authenticated
  using (public.my_role() in ('principal', 'admin'))
  with check (public.my_role() in ('principal', 'admin'));

create policy issues_admin_delete on public.issues for delete to authenticated
  using (public.my_role() = 'admin');

-- devices: admin (read) only. Device API uses the service role on the server.
drop policy if exists devices_read on public.devices;
create policy devices_read on public.devices for select to authenticated
  using (public.my_role() in ('principal', 'admin'));

-- ---------- Realtime (live dashboard / live status) ------------------
do $$ begin
  alter publication supabase_realtime add table public.issues;
exception when duplicate_object then null;
end $$;

-- ---------- Storage bucket for optional issue photos -----------------
insert into storage.buckets (id, name, public)
values ('issue-photos', 'issue-photos', true)
on conflict (id) do nothing;

drop policy if exists issue_photos_upload on storage.objects;
create policy issue_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'issue-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists issue_photos_read on storage.objects;
create policy issue_photos_read on storage.objects for select
  using (bucket_id = 'issue-photos');
