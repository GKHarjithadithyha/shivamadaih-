-- Departments, complaints, history, evidence and approved public stories.
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (btrim(name_en) <> ''),
  name_kn text,
  office_contact text,
  email text,
  jurisdiction text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.complaint_categories (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_kn text not null,
  slug text not null unique check (slug ~ '^[a-z]+(_[a-z]+)*$'),
  department_id uuid references public.departments (id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index complaint_categories_department_id_idx on public.complaint_categories (department_id);

create table app_private.complaint_counters (
  year integer primary key,
  last_value integer not null
);

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  complaint_number text not null unique,
  citizen_name text not null check (btrim(citizen_name) <> ''),
  phone text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  category_id uuid not null references public.complaint_categories (id) on delete restrict,
  description text not null check (btrim(description) <> ''),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  landmark text,
  address text,
  department_id uuid references public.departments (id) on delete restrict,
  assigned_to uuid references public.profiles (id) on delete set null,
  external_reference text,
  status text not null default 'received' check (status in
    ('received', 'under_review', 'forwarded', 'acknowledged', 'assigned',
     'in_progress', 'resolved', 'closed', 'reopened')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  consent_at timestamptz not null,
  resolution_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz,
  closed_at timestamptz,
  closed_by uuid references public.profiles (id) on delete set null,
  -- Set only when a case is closed from under_review without being resolved.
  closure_type text check (closure_type in ('spam', 'duplicate')),
  closure_reason text,
  duplicate_of uuid references public.complaints (id) on delete restrict,
  check ((latitude is null) = (longitude is null)),
  check (closure_type is null or (status = 'closed' and btrim(coalesce(closure_reason, '')) <> '')),
  check ((duplicate_of is not null) = (closure_type is not distinct from 'duplicate'))
);
create index complaints_duplicate_of_idx on public.complaints (duplicate_of);
create index complaints_closed_by_idx on public.complaints (closed_by);
create index complaints_status_idx on public.complaints (status, created_at desc);
create index complaints_assigned_to_idx on public.complaints (assigned_to, status);
create index complaints_category_id_idx on public.complaints (category_id);
create index complaints_department_id_idx on public.complaints (department_id);
create index complaints_phone_idx on public.complaints (phone);

create table public.complaint_history (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  previous_status text,
  new_status text not null,
  public_remarks text,
  -- Internal only: never returned to citizens.
  closure_type text,
  internal_reason text,
  duplicate_of uuid references public.complaints (id) on delete restrict,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index complaint_history_complaint_idx on public.complaint_history (complaint_id, created_at);
create index complaint_history_changed_by_idx on public.complaint_history (changed_by);
create index complaint_history_duplicate_of_idx on public.complaint_history (duplicate_of);

create table public.complaint_assignments (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  department_id uuid references public.departments (id) on delete restrict,
  assigned_to uuid references public.profiles (id) on delete set null,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now()
);
create index complaint_assignments_complaint_idx on public.complaint_assignments (complaint_id);
create index complaint_assignments_department_idx on public.complaint_assignments (department_id);
create index complaint_assignments_assigned_to_idx on public.complaint_assignments (assigned_to);
create index complaint_assignments_assigned_by_idx on public.complaint_assignments (assigned_by);

create table public.complaint_media (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  bucket_name text not null,
  storage_path text not null check (btrim(storage_path) <> '' and storage_path not like '%..%'),
  media_type text not null check (media_type in ('complaint_evidence', 'resolution_evidence')),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (bucket_name, storage_path),
  check (bucket_name = replace(media_type, '_', '-')),
  -- Storage policies rely on this folder layout.
  check (storage_path like complaint_id::text || '/%')
);
create index complaint_media_complaint_idx on public.complaint_media (complaint_id);
create index complaint_media_uploaded_by_idx on public.complaint_media (uploaded_by);

create table public.complaint_notes (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  note text not null check (btrim(note) <> ''),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index complaint_notes_complaint_idx on public.complaint_notes (complaint_id);
create index complaint_notes_created_by_idx on public.complaint_notes (created_by);

create table public.complaint_feedback (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  feedback text,
  created_at timestamptz not null default now()
);
create index complaint_feedback_complaint_idx on public.complaint_feedback (complaint_id);

create table public.complaint_publications (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints (id) on delete restrict,
  post_id uuid not null unique references public.posts (id) on delete cascade,
  approved_by uuid references public.profiles (id) on delete set null,
  approved_at timestamptz
);
create index complaint_publications_complaint_idx on public.complaint_publications (complaint_id);
create index complaint_publications_approved_by_idx on public.complaint_publications (approved_by);

create function app_private.can_see_assignee(p_assigned_to uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select app_private.has_permission('complaints.manage')
     and (app_private.has_role('super_admin') or coalesce(p_assigned_to = auth.uid(), false));
$$;

create function app_private.can_access_complaint(p_complaint_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.complaints c
    where c.id = p_complaint_id and app_private.can_see_assignee(c.assigned_to)
  );
$$;

create function app_private.prepare_complaint() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_year integer := extract(year from now() at time zone 'Asia/Kolkata');
  v_next integer;
  v_actor uuid := (select p.id from public.profiles p where p.id = auth.uid());
begin
  if tg_op = 'INSERT' then
    -- The row lock taken by the upsert makes numbering safe under concurrency.
    insert into app_private.complaint_counters as c (year, last_value) values (v_year, 1)
    on conflict (year) do update set last_value = c.last_value + 1
    returning c.last_value into v_next;
    new.complaint_number := 'RSM-' || v_year || '-' || lpad(v_next::text, 6, '0');
    new.status := 'received';
    new.resolved_at := null;
    new.closed_at := null;
    new.closed_by := null;
    new.closure_type := null;
    new.closure_reason := null;
    new.duplicate_of := null;
    return new;
  end if;

  if new.complaint_number <> old.complaint_number then
    raise exception 'Complaint number cannot be changed' using errcode = '22023';
  end if;
  if new.status = old.status then
    -- closed_by is left out so that removing a staff account can still null it.
    if (new.closure_type, new.closure_reason, new.duplicate_of)
       is distinct from (old.closure_type, old.closure_reason, old.duplicate_of) then
      raise exception 'Closure details can only be set by closing the complaint' using errcode = '22023';
    end if;
    return new;
  end if;

  if not (new.status = any (case old.status
    when 'received'     then array['under_review']
    when 'under_review' then array['forwarded', 'assigned', 'in_progress', 'resolved', 'closed']
    when 'forwarded'    then array['acknowledged', 'assigned', 'in_progress', 'resolved', 'under_review']
    when 'acknowledged' then array['assigned', 'in_progress', 'resolved']
    when 'assigned'     then array['in_progress', 'forwarded', 'resolved']
    when 'in_progress'  then array['assigned', 'forwarded', 'resolved']
    when 'resolved'     then array['closed', 'reopened']
    when 'closed'       then array['reopened']
    when 'reopened'     then array['under_review', 'forwarded', 'assigned', 'in_progress', 'resolved']
  end)) then
    raise exception 'Invalid status transition: % to %', old.status, new.status using errcode = '22023';
  end if;
  if new.status = 'forwarded' and new.department_id is null then
    raise exception 'A department is required before forwarding' using errcode = '22023';
  end if;
  if new.status = 'assigned' and new.department_id is null and new.assigned_to is null then
    raise exception 'A department or officer is required before marking assigned' using errcode = '22023';
  end if;

  if new.status = 'resolved' then new.resolved_at := now(); end if;
  if new.status = 'closed' then
    new.closed_at := now();
    new.closed_by := v_actor;
    if old.status = 'under_review' then
      if new.closure_type is null or btrim(coalesce(new.closure_reason, '')) = '' then
        raise exception 'A closure type and reason are required' using errcode = '22023';
      end if;
      if new.closure_type = 'duplicate' then
        -- The row lock stops two cases being marked as duplicates of each other at once.
        perform 1 from public.complaints c
          where c.id = new.duplicate_of and c.id <> new.id and c.closure_type is null for update;
        if not found or exists (select 1 from public.complaints c where c.duplicate_of = new.id) then
          raise exception 'Invalid duplicate reference' using errcode = '22023';
        end if;
      else
        new.duplicate_of := null;
      end if;
    else
      new.closure_type := null;
      new.closure_reason := null;
      new.duplicate_of := null;
    end if;
  end if;
  if new.status = 'reopened' then
    new.resolved_at := null;
    new.closed_at := null;
    new.closed_by := null;
    new.closure_type := null;
    new.closure_reason := null;
    new.duplicate_of := null;
  end if;
  return new;
end;
$$;

create function app_private.record_complaint_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old_status text := case when tg_op = 'UPDATE' then old.status end;
  v_actor uuid := (select p.id from public.profiles p where p.id = auth.uid());
begin
  if tg_op = 'INSERT' or new.status <> old.status then
    insert into public.complaint_history
      (complaint_id, previous_status, new_status, public_remarks,
       closure_type, internal_reason, duplicate_of, changed_by)
    values (new.id, v_old_status, new.status,
            nullif(current_setting('app.public_remarks', true), ''),
            new.closure_type, new.closure_reason, new.duplicate_of, v_actor);
    perform app_private.write_audit('complaint.status_changed', 'complaints', new.id,
      jsonb_strip_nulls(jsonb_build_object(
        'from', v_old_status, 'to', new.status, 'closure_type', new.closure_type)));
  end if;

  if (tg_op = 'INSERT' and (new.assigned_to is not null or new.department_id is not null))
     or (tg_op = 'UPDATE' and (new.assigned_to, new.department_id)
         is distinct from (old.assigned_to, old.department_id)) then
    insert into public.complaint_assignments (complaint_id, department_id, assigned_to, assigned_by)
    values (new.id, new.department_id, new.assigned_to, v_actor);
  end if;
  return null;
end;
$$;

create function app_private.guard_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.complaints c
                 where c.id = new.complaint_id and c.status in ('resolved', 'closed')) then
    raise exception 'Feedback is accepted only for resolved or closed complaints' using errcode = '22023';
  end if;
  return new;
end;
$$;

-- A story created from a complaint stays private until the super admin approves it.
-- If anyone else changes its text or photographs, the approval is withdrawn and it is unpublished.
create function app_private.guard_story_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.complaint_publications cp where cp.post_id = new.id) then
    return new;
  end if;
  if auth.uid() is not null and not app_private.has_role('super_admin')
     and (new.title_en, new.title_kn, new.description_en, new.description_kn,
          new.cover_image_id, new.category)
         is distinct from (old.title_en, old.title_kn, old.description_en, old.description_kn,
          old.cover_image_id, old.category) then
    update public.complaint_publications cp set approved_by = null, approved_at = null
      where cp.post_id = new.id;
    if old.publication_status = 'published' then
      new.publication_status := 'draft';
    end if;
  end if;
  if new.publication_status = 'published' and exists (
    select 1 from public.complaint_publications cp
    where cp.post_id = new.id and cp.approved_at is null) then
    raise exception 'This public story has not been approved' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function app_private.revoke_story_approval() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_post_id uuid;
begin
  if auth.uid() is null or app_private.has_role('super_admin') then
    return null;
  end if;
  if tg_op = 'DELETE' then v_post_id := old.post_id; else v_post_id := new.post_id; end if;
  update public.complaint_publications cp set approved_by = null, approved_at = null
    where cp.post_id = v_post_id;
  if found then
    update public.posts p set publication_status = 'draft'
      where p.id = v_post_id and p.publication_status = 'published';
  end if;
  return null;
end;
$$;

create trigger departments_set_updated_at before update on public.departments
  for each row execute function app_private.set_updated_at();
create trigger complaints_prepare before insert or update on public.complaints
  for each row execute function app_private.prepare_complaint();
create trigger complaints_record after insert or update on public.complaints
  for each row execute function app_private.record_complaint_changes();
create trigger complaints_set_updated_at before update on public.complaints
  for each row execute function app_private.set_updated_at();
create trigger complaint_feedback_guard before insert on public.complaint_feedback
  for each row execute function app_private.guard_feedback();
create trigger posts_guard_story before update on public.posts
  for each row execute function app_private.guard_story_publish();
create trigger post_media_revoke_story_approval after insert or update or delete on public.post_media
  for each row execute function app_private.revoke_story_approval();

create function public.update_complaint_status(
  p_complaint_id uuid, p_status text, p_public_remarks text default null
) returns public.complaints
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.complaints;
begin
  if not app_private.can_access_complaint(p_complaint_id) then
    raise exception 'Not authorised for this complaint' using errcode = '42501';
  end if;
  perform set_config('app.public_remarks', coalesce(p_public_remarks, ''), true);
  update public.complaints c set status = p_status where c.id = p_complaint_id returning * into v_row;
  perform set_config('app.public_remarks', '', true);
  return v_row;
end;
$$;

create function public.assign_complaint(
  p_complaint_id uuid, p_department_id uuid, p_assignee uuid
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app_private.can_access_complaint(p_complaint_id) then
    raise exception 'Not authorised for this complaint' using errcode = '42501';
  end if;
  if p_assignee is not null and not exists (
    select 1 from public.profiles pr
    join public.user_roles ur on ur.user_id = pr.id
    join public.role_permissions rp on rp.role_id = ur.role_id
    join public.permissions p on p.id = rp.permission_id
    where pr.id = p_assignee and pr.is_active and p.permission_key = 'complaints.manage') then
    raise exception 'Assignee must be an active complaint officer' using errcode = '22023';
  end if;
  update public.complaints c
  set department_id = p_department_id, assigned_to = p_assignee
  where c.id = p_complaint_id;
end;
$$;

create function public.create_public_story(
  p_complaint_id uuid, p_title_en text, p_title_kn text,
  p_description_en text, p_description_kn text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_post_id uuid;
begin
  if not app_private.can_access_complaint(p_complaint_id) then
    raise exception 'Not authorised for this complaint' using errcode = '42501';
  end if;
  if not exists (select 1 from public.complaints c
                 where c.id = p_complaint_id and c.status in ('resolved', 'closed')) then
    raise exception 'Only a resolved complaint can become a story' using errcode = '22023';
  end if;
  -- Text is supplied by staff. Nothing is copied from the private complaint.
  insert into public.posts
    (category, project_status, title_en, title_kn, description_en, description_kn)
  values ('development_work', 'completed', p_title_en, p_title_kn, p_description_en, p_description_kn)
  returning id into v_post_id;
  insert into public.complaint_publications (complaint_id, post_id) values (p_complaint_id, v_post_id);
  return v_post_id;
end;
$$;

create function public.approve_public_story(p_post_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not app_private.has_role('super_admin') then
    raise exception 'Not authorised to approve public stories' using errcode = '42501';
  end if;
  update public.complaint_publications cp
  set approved_by = auth.uid(), approved_at = now()
  where cp.post_id = p_post_id and cp.approved_at is null;
  if not found then
    raise exception 'No story is awaiting approval' using errcode = 'P0002';
  end if;
  update public.posts p set publication_status = 'published' where p.id = p_post_id;
end;
$$;

-- Closes a case under review as spam or a duplicate. The reason stays internal.
create function public.close_complaint(
  p_complaint_id uuid, p_closure_type text, p_reason text, p_duplicate_number text default null
) returns public.complaints
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.complaints;
  v_duplicate uuid;
begin
  if not app_private.can_access_complaint(p_complaint_id) then
    raise exception 'Not authorised for this complaint' using errcode = '42501';
  end if;
  if p_closure_type = 'duplicate' then
    select c.id into v_duplicate from public.complaints c
      where c.complaint_number = p_duplicate_number;
    if v_duplicate is null then
      raise exception 'Invalid duplicate reference' using errcode = '22023';
    end if;
  elsif p_duplicate_number is not null then
    raise exception 'A duplicate reference is only valid for duplicates' using errcode = '22023';
  end if;

  update public.complaints c
  set status = 'closed', closure_type = p_closure_type, closure_reason = p_reason,
      duplicate_of = v_duplicate
  where c.id = p_complaint_id and c.status = 'under_review'
  returning * into v_row;
  if not found then
    raise exception 'Only a complaint under review can be closed this way' using errcode = '22023';
  end if;
  return v_row;
end;
$$;

-- Unassigned cases with no personal details: no name, phone, location, description or files.
create function public.get_unassigned_complaint_queue()
returns table (
  id uuid, complaint_number text, category_id uuid, department_id uuid,
  status text, priority text, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select c.id, c.complaint_number, c.category_id, c.department_id, c.status, c.priority, c.created_at
  from public.complaints c
  where app_private.has_permission('complaints.manage')
    and c.assigned_to is null and c.status <> 'closed'
  order by c.created_at;
$$;

-- Backend only (service_role). The caller MUST verify the mobile number (OTP) first.
create function public.get_complaint_for_citizen(p_complaint_number text, p_verified_phone text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'complaint_number', c.complaint_number,
    'status', c.status,
    'created_at', c.created_at,
    'external_reference', c.external_reference,
    'resolution_notes', c.resolution_notes,
    'timeline', (select jsonb_agg(jsonb_build_object(
                   'status', h.new_status, 'remarks', h.public_remarks, 'at', h.created_at)
                   order by h.created_at, h.id)
                 from public.complaint_history h where h.complaint_id = c.id))
  from public.complaints c
  where c.complaint_number = p_complaint_number and c.phone = p_verified_phone;
$$;

-- Backend only (service_role), after the same mobile verification.
create function public.reopen_complaint_for_citizen(
  p_complaint_number text, p_verified_phone text, p_reason text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_found boolean;
begin
  perform set_config('app.public_remarks', coalesce(p_reason, ''), true);
  update public.complaints c set status = 'reopened'
  where c.complaint_number = p_complaint_number and c.phone = p_verified_phone
    and c.status in ('resolved', 'closed') and c.closure_type is null;
  v_found := found;
  perform set_config('app.public_remarks', '', true);
  return v_found;
end;
$$;
