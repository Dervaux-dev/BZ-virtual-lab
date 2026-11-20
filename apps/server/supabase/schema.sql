-- BZ Virtual Lab - Supabase schema
-- Run this in the Supabase SQL editor, then set STORAGE=supabase and the
-- SUPABASE_* variables in backend/.env.
--
-- The backend talks to Supabase with the service role key, so it bypasses RLS.
-- If you later let the browser talk to Supabase directly, add RLS policies
-- for the authenticated user on both tables.

create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  subjects text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists experiments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles (id) on delete cascade,
  name text not null,
  subject text not null check (subject in ('chemistry', 'biology', 'physics')),
  items jsonb not null default '[]'::jsonb,
  connections jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists experiments_owner_idx on experiments (owner_id);
create index if not exists experiments_updated_idx on experiments (owner_id, updated_at desc);

alter table profiles enable row level security;
alter table experiments enable row level security;
