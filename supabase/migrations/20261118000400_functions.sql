-- Functions the app calls, plus the triggers that keep data honest.

-- ---------------------------------------------------------------------------
-- updated_at
create or replace function app.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['schools', 'school_members', 'classes', 'students', 'guardians'] loop
    execute format(
      'create trigger touch_updated_at before update on public.%I
         for each row execute function app.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Audit trail for records that matter (CLAUDE.md rule 7).
create or replace function app.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_school uuid;
  v_row uuid;
begin
  if tg_table_name = 'schools' then
    v_school := coalesce(new.id, old.id);
  else
    v_school := coalesce(new.school_id, old.school_id);
  end if;
  -- Skip rows whose school is being deleted (cascade), which would violate the FK.
  if tg_op = 'DELETE' and not exists (select 1 from public.schools where id = v_school) then
    return old;
  end if;
  begin
    v_row := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'))::uuid;
  exception when others then
    v_row := null;
  end;
  insert into public.audit_log (school_id, actor, action, table_name, row_id, old_data, new_data)
  values (
    v_school, auth.uid(), lower(tg_op), tg_table_name, v_row,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['schools', 'school_members', 'classes', 'students', 'guardians', 'student_guardians', 'pickup_adults'] loop
    execute format(
      'create trigger audit after insert or update or delete on public.%I
         for each row execute function app.audit()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- A school must always keep at least one active proprietor.
create or replace function app.keep_a_proprietor()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.role <> 'proprietor' or old.status <> 'active' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'proprietor' and new.status = 'active' then
    return new;
  end if;
  if not exists (select 1 from public.schools where id = old.school_id) then
    return coalesce(new, old); -- the whole school is being deleted
  end if;
  if not exists (
    select 1 from public.school_members m
    where m.school_id = old.school_id and m.id <> old.id
      and m.role = 'proprietor' and m.status = 'active'
  ) then
    raise exception 'A school must keep at least one active proprietor'
      using errcode = 'check_violation';
  end if;
  return coalesce(new, old);
end $$;

create trigger keep_a_proprietor before update or delete on public.school_members
  for each row execute function app.keep_a_proprietor();

-- ---------------------------------------------------------------------------
-- Phone numbers in auth.users are stored without a leading '+'.
create or replace function app.current_phone()
returns text language sql stable security definer set search_path = '' as $$
  select case
    when u.phone is null or u.phone = '' then null
    else '+' || ltrim(u.phone, '+')
  end
  from auth.users u where u.id = auth.uid();
$$;

-- ---------------------------------------------------------------------------
-- Create a school. The caller becomes its first proprietor.
create or replace function public.create_school(
  p_name text,
  p_slug text,
  p_full_name text,
  p_town text default null,
  p_sections text[] default array['Nursery', 'Primary', 'Junior Secondary', 'Senior Secondary']
)
returns public.schools
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_school public.schools;
  v_slug text := lower(trim(p_slug));
  i int;
begin
  if v_uid is null then
    raise exception 'Sign in to create a school' using errcode = 'insufficient_privilege';
  end if;
  if exists (select 1 from public.schools where slug = v_slug) then
    raise exception 'That web address is taken' using errcode = 'unique_violation';
  end if;

  insert into public.schools (name, slug, town, created_by)
  values (trim(p_name), v_slug, nullif(trim(p_town), ''), v_uid)
  returning * into v_school;

  insert into public.school_members (school_id, user_id, role, full_name, phone, status)
  values (v_school.id, v_uid, 'proprietor', trim(p_full_name), app.current_phone(), 'active');

  if p_sections is not null then
    for i in 1 .. coalesce(array_length(p_sections, 1), 0) loop
      insert into public.sections (school_id, name, sort_order)
      values (v_school.id, trim(p_sections[i]), i);
    end loop;
  end if;

  return v_school;
end $$;

-- ---------------------------------------------------------------------------
-- Link invites to the signed-in user by phone: staff invites and guardian records.
-- Called after every sign-in. Returns how many records were linked.
create or replace function public.claim_by_phone()
returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := app.current_phone();
  v_members int;
  v_guardians int;
begin
  if v_uid is null or v_phone is null then
    return 0;
  end if;

  update public.school_members
     set user_id = v_uid, status = 'active'
   where phone = v_phone and user_id is null and status = 'invited';
  get diagnostics v_members = row_count;

  update public.guardians
     set user_id = v_uid
   where phone = v_phone and user_id is null;
  get diagnostics v_guardians = row_count;

  return v_members + v_guardians;
end $$;

-- ---------------------------------------------------------------------------
-- The signed-in user's schools and what they can do in each.
create or replace function public.my_schools()
returns table (
  school_id uuid,
  slug text,
  name text,
  town text,
  brand_color text,
  roles public.member_role[],
  is_guardian boolean
)
language sql stable security definer set search_path = '' as $$
  with staff as (
    select m.school_id, array_agg(m.role order by m.role) as roles
    from public.school_members m
    where m.user_id = auth.uid() and m.status = 'active'
    group by m.school_id
  ),
  fam as (
    select distinct g.school_id from public.guardians g where g.user_id = auth.uid()
  ),
  ids as (
    select staff.school_id from staff union select fam.school_id from fam
  )
  select s.id, s.slug, s.name, s.town, s.brand_color,
         coalesce(staff.roles, '{}'::public.member_role[]),
         fam.school_id is not null
  from ids
  join public.schools s on s.id = ids.school_id
  left join staff on staff.school_id = s.id
  left join fam on fam.school_id = s.id
  order by s.name;
$$;

-- Is a web address free? Used by the create-school form.
create or replace function public.slug_available(p_slug text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.schools where slug = lower(trim(p_slug)));
$$;

revoke all on function public.create_school(text, text, text, text, text[]) from public, anon;
revoke all on function public.claim_by_phone() from public, anon;
revoke all on function public.my_schools() from public, anon;
revoke all on function public.slug_available(text) from public, anon;
grant execute on function public.create_school(text, text, text, text, text[]) to authenticated;
grant execute on function public.claim_by_phone() to authenticated;
grant execute on function public.my_schools() to authenticated;
grant execute on function public.slug_available(text) to authenticated;

revoke all on all functions in schema app from public;
grant execute on all functions in schema app to authenticated;
