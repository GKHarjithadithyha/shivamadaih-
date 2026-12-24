-- Staff, roles, permissions, audit log and shared helpers.
create schema if not exists app_private;
revoke all on schema app_private from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (btrim(full_name) <> ''),
  email text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.roles (
  id smallint generated always as identity primary key,
  name text not null unique,
  description text not null,
  created_at timestamptz not null default now()
);

create table public.permissions (
  id smallint generated always as identity primary key,
  permission_key text not null unique,
  description text not null
);

create table public.role_permissions (
  role_id smallint not null references public.roles (id) on delete cascade,
  permission_id smallint not null references public.permissions (id) on delete cascade,
  primary key (role_id, permission_id)
);
create index role_permissions_permission_id_idx on public.role_permissions (permission_id);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role_id smallint not null references public.roles (id) on delete restrict,
  primary key (user_id, role_id)
);
create index user_roles_role_id_idx on public.user_roles (role_id);

-- actor_id has no foreign key so the trail survives account removal.
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  sanitised_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);

create function app_private.has_permission(p_key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles pr
    join public.user_roles ur on ur.user_id = pr.id
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.id = rp.permission_id
    where pr.id = auth.uid() and pr.is_active and p.permission_key = p_key
  );
$$;

create function app_private.has_role(p_role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles pr
    join public.user_roles ur on ur.user_id = pr.id
    join public.roles r on r.id = ur.role_id
    where pr.id = auth.uid() and pr.is_active and r.name = p_role
  );
$$;

create function app_private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles pr
    join public.user_roles ur on ur.user_id = pr.id
    where pr.id = auth.uid() and pr.is_active
  );
$$;

create function app_private.write_audit(
  p_action text, p_entity_type text, p_entity_id uuid, p_metadata jsonb default '{}'::jsonb
) returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, sanitised_metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, p_metadata);
$$;

create function app_private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- A signed-in user may edit their own name, phone and avatar, never their access.
create function app_private.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not app_private.has_permission('staff.manage')
     and (new.id, new.is_active, new.email) is distinct from (old.id, old.is_active, old.email) then
    raise exception 'Only a staff manager may change account access fields' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function app_private.audit_role_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  perform app_private.write_audit(
    case tg_op when 'INSERT' then 'staff.role_granted'
               when 'DELETE' then 'staff.role_revoked'
               else 'staff.role_changed' end,
    'user_roles', r.user_id, jsonb_build_object('role_id', r.role_id));
  return null;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function app_private.guard_profile();
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function app_private.set_updated_at();
create trigger user_roles_audit after insert or update or delete on public.user_roles
  for each row execute function app_private.audit_role_change();
