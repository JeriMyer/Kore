-- Kore foundations: tenants, people, structure.
-- Rules (see CLAUDE.md): every tenant-owned table carries school_id; child rows reference
-- parents with a composite (id, school_id) key so a row can never point across schools.

create schema if not exists app;

create type public.member_role as enum (
  'proprietor', 'bursar', 'head_teacher', 'teacher', 'gate_officer'
);

-- A group sits above schools for multi-campus owners.
create table public.school_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 120),
  created_at timestamptz not null default now()
);

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.school_groups (id) on delete set null,
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  name text not null check (length(name) between 2 and 120),
  town text check (length(town) <= 120),
  brand_color text not null default '#0BA4DB'
    check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url text,
  sms_sender text check (sms_sender ~ '^[A-Za-z0-9 ]{1,11}$'),
  attendance_cutoff time not null default '08:30',
  quiet_hours_start time not null default '19:00',
  quiet_hours_end time not null default '07:00',
  modules jsonb not null default
    '{"finance": true, "attendance": true, "students": true, "staff": true, "academics": true, "communication": true, "reports": true}'::jsonb,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Staff roles. Parents are not members; they are guardians (below).
-- An invite is a row with a phone and no user_id; signing in with that phone claims it.
create table public.school_members (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  role public.member_role not null,
  full_name text not null check (length(full_name) between 2 and 120),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'invited' check (status in ('invited', 'active', 'suspended')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, school_id),
  check (user_id is not null or phone is not null)
);
create unique index school_members_user_role
  on public.school_members (school_id, user_id, role) where user_id is not null;
create unique index school_members_phone_role
  on public.school_members (school_id, phone, role) where phone is not null;
create index school_members_user on public.school_members (user_id);

create table public.sections (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (school_id, name),
  unique (id, school_id)
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  section_id uuid not null,
  name text not null check (length(name) between 1 and 60),
  arm text not null default '' check (length(arm) <= 30),
  sort_order int not null default 0,
  class_teacher_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, name, arm),
  unique (id, school_id),
  foreign key (section_id, school_id) references public.sections (id, school_id) on delete restrict,
  foreign key (class_teacher_id, school_id) references public.school_members (id, school_id) on delete set null (class_teacher_id)
);
create index classes_teacher on public.classes (class_teacher_id);

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  class_id uuid not null,
  admission_no text not null check (length(admission_no) between 1 and 40),
  first_name text not null check (length(first_name) between 1 and 60),
  last_name text not null check (length(last_name) between 1 and 60),
  other_names text check (length(other_names) <= 120),
  gender text check (gender in ('F', 'M')),
  date_of_birth date,
  status text not null default 'active' check (status in ('active', 'withdrawn', 'graduated')),
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, admission_no),
  unique (id, school_id),
  foreign key (class_id, school_id) references public.classes (id, school_id) on delete restrict
);
create index students_class on public.students (class_id);
create index students_name on public.students (school_id, last_name, first_name);

-- Parents and guardians. A guardian exists before they ever sign in; user_id is set when they claim.
create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null check (length(full_name) between 2 and 120),
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  whatsapp_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (school_id, phone),
  unique (id, school_id)
);
create index guardians_user on public.guardians (user_id);

create table public.student_guardians (
  school_id uuid not null references public.schools (id) on delete cascade,
  student_id uuid not null,
  guardian_id uuid not null,
  relationship text not null default 'Parent' check (length(relationship) between 1 and 40),
  is_primary boolean not null default false,
  can_pickup boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (student_id, guardian_id),
  foreign key (student_id, school_id) references public.students (id, school_id) on delete cascade,
  foreign key (guardian_id, school_id) references public.guardians (id, school_id) on delete cascade
);
create index student_guardians_guardian on public.student_guardians (guardian_id);

-- Adults allowed to collect a child who are not guardians (drivers, aunts, nannies).
create table public.pickup_adults (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  student_id uuid not null,
  full_name text not null check (length(full_name) between 2 and 120),
  relationship text not null check (length(relationship) between 1 and 40),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  photo_url text,
  added_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (student_id, school_id) references public.students (id, school_id) on delete cascade
);
create index pickup_adults_student on public.pickup_adults (student_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  school_id uuid not null references public.schools (id) on delete cascade,
  actor uuid,
  action text not null check (action in ('insert', 'update', 'delete')),
  table_name text not null,
  row_id uuid,
  old_data jsonb,
  new_data jsonb,
  at timestamptz not null default now()
);
create index audit_log_school_at on public.audit_log (school_id, at desc);
