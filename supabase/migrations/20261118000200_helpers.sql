-- Permission helpers used by every RLS policy.
-- SECURITY DEFINER so they can read membership tables without recursing through RLS.
-- All take explicit ids and only ever answer about the calling user (auth.uid()).

create or replace function app.is_staff(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_members m
    where m.school_id = p_school and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create or replace function app.has_role(p_school uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.school_members m
    where m.school_id = p_school and m.user_id = auth.uid() and m.status = 'active'
      and m.role = any (p_roles)
  );
$$;

-- Proprietor, bursar, head teacher: whole-school record access.
create or replace function app.is_admin(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.has_role(p_school, array['proprietor', 'bursar', 'head_teacher']::public.member_role[]);
$$;

create or replace function app.is_guardian_in(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.guardians g
    where g.school_id = p_school and g.user_id = auth.uid()
  );
$$;

create or replace function app.is_member(p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select app.is_staff(p_school) or app.is_guardian_in(p_school);
$$;

create or replace function app.teaches_class(p_class uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.classes c
    join public.school_members m on m.id = c.class_teacher_id and m.school_id = c.school_id
    where c.id = p_class and m.user_id = auth.uid() and m.status = 'active'
      and m.role in ('teacher', 'head_teacher')
  );
$$;

create or replace function app.is_guardian_of(p_student uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id and g.school_id = sg.school_id
    where sg.student_id = p_student and g.user_id = auth.uid()
  );
$$;

-- Who may see a student: admins and gate officers (whole school), the class teacher, the child's guardians.
create or replace function app.can_see_student(p_student uuid, p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    app.has_role(p_school, array['proprietor', 'bursar', 'head_teacher', 'gate_officer']::public.member_role[])
    or exists (
      select 1 from public.students s
      where s.id = p_student and s.school_id = p_school and app.teaches_class(s.class_id)
    )
    or app.is_guardian_of(p_student);
$$;

-- Who may see a guardian's contact details: admins, the guardian themself, teachers of their children.
create or replace function app.can_see_guardian(p_guardian uuid, p_school uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    app.is_admin(p_school)
    or exists (select 1 from public.guardians g where g.id = p_guardian and g.user_id = auth.uid())
    or exists (
      select 1 from public.student_guardians sg
      join public.students s on s.id = sg.student_id and s.school_id = sg.school_id
      where sg.guardian_id = p_guardian and sg.school_id = p_school and app.teaches_class(s.class_id)
    );
$$;

revoke all on all functions in schema app from public;
grant usage on schema app to authenticated;
grant execute on all functions in schema app to authenticated;
