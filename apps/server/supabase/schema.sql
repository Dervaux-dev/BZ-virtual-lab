-- BZ Virtual Lab - Supabase schema
-- Run this in the Supabase SQL editor, then set STORAGE=supabase and the
-- SUPABASE_* variables in backend/.env.
--
-- The backend talks to Supabase with the service role key, so it bypasses RLS.
-- If you later let the browser talk to Supabase directly, add RLS policies
-- for the authenticated user on both tables.

create extension if not exists "pgcrypto";

create table if not exists school_access_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  school_name text not null,
  active boolean not null default true,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  created_at timestamptz not null default now()
);

alter table school_access_codes
  add column if not exists expires_at timestamptz,
  add column if not exists max_uses integer check (max_uses is null or max_uses > 0);

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  subjects text[] not null default '{}',
  school_name text,
  school_code_id uuid references school_access_codes (id),
  paid_until timestamptz,
  trial_ends_at timestamptz,
  created_at timestamptz not null default now()
);

alter table profiles
  add column if not exists school_code_id uuid references school_access_codes (id),
  add column if not exists school_name text,
  add column if not exists paid_until timestamptz,
  add column if not exists trial_ends_at timestamptz;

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

create table if not exists student_payments (
  id uuid primary key,
  user_id uuid not null references profiles (id) on delete cascade,
  provider text not null check (provider in ('mtn', 'airtel')),
  phone text not null,
  status text not null default 'pending' check (status in ('pending', 'successful', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists student_payments_user_created_idx
  on student_payments (user_id, created_at desc);
create unique index if not exists student_payments_one_pending_per_user
  on student_payments (user_id)
  where status = 'pending';

create or replace function complete_student_payment(requested_payment_id uuid)
returns table (
  id uuid,
  user_id uuid,
  provider text,
  phone text,
  status text,
  created_at timestamptz,
  paid_until timestamptz
)
language plpgsql
as $$
declare
  payment_row student_payments%rowtype;
  access_until timestamptz;
begin
  select * into payment_row
  from student_payments
  where student_payments.id = requested_payment_id
  for update;

  if not found or payment_row.status = 'failed' then
    return;
  end if;

  if payment_row.status = 'pending' then
    update profiles
    set paid_until = greatest(coalesce(profiles.paid_until, now()), now()) + interval '1 month'
    where profiles.id = payment_row.user_id
    returning profiles.paid_until into access_until;

    if access_until is null then
      raise exception 'Profile not found for payment';
    end if;

    update student_payments
    set status = 'successful'
    where student_payments.id = payment_row.id
    returning * into payment_row;
  else
    select profiles.paid_until into access_until
    from profiles
    where profiles.id = payment_row.user_id;
  end if;

  return query
  select payment_row.id, payment_row.user_id, payment_row.provider,
         payment_row.phone, payment_row.status, payment_row.created_at, access_until;
end;
$$;

alter table profiles enable row level security;
alter table experiments enable row level security;
alter table school_access_codes enable row level security;
alter table student_payments enable row level security;
