-- BZ Virtual Lab - missing tables for the production database
-- Paste this in the Supabase SQL editor (Dashboard > SQL Editor > Run).
-- Safe to run more than once: every statement is guarded.

-- Classes and teacher assignments
create table if not exists teaching_classes (
  id uuid primary key default gen_random_uuid(),
  school_name text not null,
  name text not null,
  subject text not null check (subject in ('chemistry', 'biology', 'physics')),
  teacher_id uuid not null references profiles (id) on delete cascade,
  teacher_name text not null,
  join_code text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists teaching_classes_teacher_idx on teaching_classes (teacher_id);

create table if not exists class_members (
  class_id uuid not null references teaching_classes (id) on delete cascade,
  student_id uuid not null references profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create index if not exists class_members_student_idx on class_members (student_id);

create table if not exists class_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references teaching_classes (id) on delete cascade,
  teacher_id uuid not null references profiles (id) on delete cascade,
  title text not null,
  instructions text not null default '',
  subject text not null check (subject in ('chemistry', 'biology', 'physics')),
  due_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists class_assignments_class_idx on class_assignments (class_id);

create table if not exists assignment_submissions (
  assignment_id uuid not null references class_assignments (id) on delete cascade,
  student_id uuid not null references profiles (id) on delete cascade,
  submitted_at timestamptz not null default now(),
  note text not null default '',
  primary key (assignment_id, student_id)
);

-- Lab activity (used by the student guidance and teacher progress view)
create table if not exists lab_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  subject text not null check (subject in ('chemistry', 'biology', 'physics')),
  experiment_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists lab_runs_user_subject_idx on lab_runs (user_id, subject, created_at);

-- Student feedback (form on the subjects page, list on the school admin page)
create table if not exists student_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  message text not null,
  rating integer not null check (rating between 1 and 5),
  status text not null default 'open' check (status in ('open', 'corrected', 'dismissed')),
  created_at timestamptz not null default now(),
  corrected_at timestamptz
);

create index if not exists student_feedback_created_idx on student_feedback (created_at desc);

-- The API uses the service role key, which bypasses RLS; enable anyway.
alter table teaching_classes enable row level security;
alter table class_members enable row level security;
alter table class_assignments enable row level security;
alter table assignment_submissions enable row level security;
alter table lab_runs enable row level security;
alter table student_feedback enable row level security;
