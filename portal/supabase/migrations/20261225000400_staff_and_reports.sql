alter table public.profiles
  add column deactivated_at timestamptz,
  add column deactivated_by uuid references public.profiles on delete set null;
create index profiles_deactivated_by_idx on public.profiles (deactivated_by);

create or replace function app_private.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not app_private.has_permission('staff.manage')
     and (new.id,new.is_active,new.email,new.deactivated_at,new.deactivated_by)
       is distinct from (old.id,old.is_active,old.email,old.deactivated_at,old.deactivated_by) then
    raise exception 'Only a staff manager may change account access fields' using errcode = '42501';
  end if;
  if new.is_active is distinct from old.is_active then
    new.deactivated_at := case when not new.is_active then now() end;
    new.deactivated_by := case when not new.is_active then auth.uid() end;
  end if;
  return new;
end;
$$;

create function app_private.guard_last_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  admin_role smallint;
begin
  select id into admin_role from public.roles where name = 'super_admin';
  if tg_table_name = 'profiles' then
    if not old.is_active or not exists (select from public.user_roles
      where user_id = old.id and role_id = admin_role) then return old; end if;
  elsif old.role_id <> admin_role then
    return old;
  end if;

  -- Serialize removals across both tables. A concurrent snapshot must retry.
  update public.roles set name = name where id = admin_role;
  if not exists (select from public.user_roles u join public.profiles p on p.id = u.user_id
                 where u.role_id = admin_role and p.is_active) then
    raise exception 'Cannot remove the last active super admin' using errcode = '23514';
  end if;
  return old;
end;
$$;
revoke all on function app_private.guard_last_admin from public, anon, authenticated, service_role;
create trigger profiles_last_admin after update of is_active on public.profiles
  for each row when (old.is_active and not new.is_active)
  execute function app_private.guard_last_admin();
-- Deleting a profile cascades to user_roles.
create trigger user_roles_last_admin after delete or update on public.user_roles
  for each row execute function app_private.guard_last_admin();

alter policy site_settings_staff on public.site_settings
  using (app_private.has_role('super_admin') and app_private.has_permission('settings.manage'))
  with check (app_private.has_role('super_admin') and app_private.has_permission('settings.manage'));

alter table public.complaint_history add column public_remarks_kn text;

-- Inclusive Indian calendar dates. Keep the export projection explicit.
create function public.complaint_report("from" date, "to" date)
returns table (complaint_number text, category text, department text, status text,
  priority text, created_at timestamptz, resolved_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app_private.has_role('super_admin') then
    raise exception 'Super admin required' using errcode = '42501';
  end if;
  return query
    select c.complaint_number, k.name_en, d.name_en, c.status, c.priority, c.created_at, c.resolved_at
    from public.complaints c join public.complaint_categories k on k.id = c.category_id
    left join public.departments d on d.id = c.department_id
    where c.created_at >= ($1::timestamp at time zone 'Asia/Kolkata')
      and c.created_at < (($2 + 1)::timestamp at time zone 'Asia/Kolkata')
    order by c.created_at, c.complaint_number;
end;
$$;
revoke all on function public.complaint_report from public, anon, authenticated, service_role;
grant execute on function public.complaint_report to authenticated;
