-- Row-level security and table privileges.
-- Signed-out visitors (anon) get nothing. Signed-in users get table privileges,
-- and RLS decides which rows. school_id and ownership columns are never updatable.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;

do $$
declare t text;
begin
  foreach t in array array[
    'school_groups', 'schools', 'school_members', 'sections', 'classes', 'students',
    'guardians', 'student_guardians', 'pickup_adults', 'audit_log'
  ] loop
    -- ENABLE (not FORCE): the definer helpers and triggers, owned by the migration role,
    -- must read these tables without going back through the policies.
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Privileges: select/insert/delete where policies allow; update only on safe columns.
grant select on public.school_groups to authenticated;
grant select on public.schools to authenticated;
grant update (name, town, brand_color, logo_url, sms_sender, attendance_cutoff,
              quiet_hours_start, quiet_hours_end, modules) on public.schools to authenticated;
grant select, insert, delete on public.school_members to authenticated;
grant update (role, full_name, phone, status) on public.school_members to authenticated;
grant select, insert, delete on public.sections to authenticated;
grant update (name, sort_order) on public.sections to authenticated;
grant select, insert, delete on public.classes to authenticated;
grant update (section_id, name, arm, sort_order, class_teacher_id) on public.classes to authenticated;
grant select, insert, delete on public.students to authenticated;
grant update (class_id, admission_no, first_name, last_name, other_names, gender,
              date_of_birth, status, photo_url) on public.students to authenticated;
grant select, insert, delete on public.guardians to authenticated;
grant update (full_name, phone, email, whatsapp_opt_in) on public.guardians to authenticated;
grant select, insert, delete on public.student_guardians to authenticated;
grant update (relationship, is_primary, can_pickup) on public.student_guardians to authenticated;
grant select, insert, delete on public.pickup_adults to authenticated;
grant update (full_name, relationship, phone, photo_url) on public.pickup_adults to authenticated;
grant select on public.audit_log to authenticated;

-- school_groups: visible to proprietors of a school in the group.
create policy school_groups_select on public.school_groups for select to authenticated
  using (exists (
    select 1 from public.schools s
    where s.group_id = school_groups.id
      and app.has_role(s.id, array['proprietor']::public.member_role[])
  ));

-- schools
create policy schools_select on public.schools for select to authenticated
  using (app.is_member(id));
create policy schools_update on public.schools for update to authenticated
  using (app.has_role(id, array['proprietor']::public.member_role[]))
  with check (app.has_role(id, array['proprietor']::public.member_role[]));

-- school_members: staff see the staff list; anyone sees their own rows.
-- Only proprietors manage staff, and new rows are invites (no user_id) or their own extra roles.
create policy members_select on public.school_members for select to authenticated
  using (app.is_staff(school_id) or user_id = auth.uid());
create policy members_insert on public.school_members for insert to authenticated
  with check (
    app.has_role(school_id, array['proprietor']::public.member_role[])
    and (user_id is null or user_id = auth.uid())
  );
create policy members_update on public.school_members for update to authenticated
  using (app.has_role(school_id, array['proprietor']::public.member_role[]))
  with check (app.has_role(school_id, array['proprietor']::public.member_role[]));
create policy members_delete on public.school_members for delete to authenticated
  using (app.has_role(school_id, array['proprietor']::public.member_role[]));

-- sections and classes: everyone in the school can read; admins manage.
create policy sections_select on public.sections for select to authenticated
  using (app.is_member(school_id));
create policy sections_write on public.sections for all to authenticated
  using (app.is_admin(school_id)) with check (app.is_admin(school_id));

create policy classes_select on public.classes for select to authenticated
  using (app.is_member(school_id));
create policy classes_write on public.classes for all to authenticated
  using (app.is_admin(school_id)) with check (app.is_admin(school_id));

-- students
create policy students_select on public.students for select to authenticated
  using (app.can_see_student(id, school_id));
create policy students_insert on public.students for insert to authenticated
  with check (app.is_admin(school_id));
create policy students_update on public.students for update to authenticated
  using (app.is_admin(school_id)) with check (app.is_admin(school_id));
create policy students_delete on public.students for delete to authenticated
  using (app.is_admin(school_id));

-- guardians
create policy guardians_select on public.guardians for select to authenticated
  using (app.can_see_guardian(id, school_id));
create policy guardians_write on public.guardians for all to authenticated
  using (app.is_admin(school_id)) with check (app.is_admin(school_id));

-- student_guardians
create policy student_guardians_select on public.student_guardians for select to authenticated
  using (app.can_see_student(student_id, school_id));
create policy student_guardians_write on public.student_guardians for all to authenticated
  using (app.is_admin(school_id)) with check (app.is_admin(school_id));

-- pickup_adults: admins and the child's own guardians manage the list.
create policy pickup_select on public.pickup_adults for select to authenticated
  using (app.can_see_student(student_id, school_id));
create policy pickup_insert on public.pickup_adults for insert to authenticated
  with check (app.is_admin(school_id) or app.is_guardian_of(student_id));
create policy pickup_update on public.pickup_adults for update to authenticated
  using (app.is_admin(school_id) or app.is_guardian_of(student_id))
  with check (app.is_admin(school_id) or app.is_guardian_of(student_id));
create policy pickup_delete on public.pickup_adults for delete to authenticated
  using (app.is_admin(school_id) or app.is_guardian_of(student_id));

-- audit_log: proprietors only; rows are written by triggers, never by users.
create policy audit_select on public.audit_log for select to authenticated
  using (app.has_role(school_id, array['proprietor']::public.member_role[]));
