-- Phase 13B. Record whether 200 was present before first use for rollback.
begin;
do $precheck$
begin
  if exists (
    select 1 from public.media
    where deleted_at is null and sha256 is not null
      and bucket_name in ('public-portfolio', 'profile-images', 'website-assets')
    group by bucket_name, sha256 having count(*) > 1
  ) then
    raise exception 'Phase 13B aborted: duplicate active media rows share a bucket and SHA256. Review duplicates before retrying.';
  end if;
end;
$precheck$;

-- Existing duplicates require operator review. Never delete referenced files automatically.
create unique index if not exists media_active_bucket_sha256_uidx on public.media (bucket_name, sha256)
  where deleted_at is null and sha256 is not null
    and bucket_name in ('public-portfolio', 'profile-images', 'website-assets');

-- Preserve the full counter once it exceeds six digits (lpad otherwise truncates).
create or replace function app_private.prepare_complaint() returns trigger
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
    new.complaint_number := 'RSM-' || v_year || '-' || lpad(v_next::text, greatest(6, length(v_next::text)), '0');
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


-- An album can be shown as a photo strip in one public section, and each photo can name its place.
alter table public.albums
  add column if not exists category text check (category in ('development_work','function_inauguration','public_meeting'));
alter table public.media
  add column if not exists location_en text check (char_length(location_en) <= 300),
  add column if not exists location_kn text check (char_length(location_kn) <= 300);

-- Public reads use column grants, so new columns are hidden until granted.
grant select (category) on public.albums to anon;
grant select (location_en, location_kn) on public.media to anon;

-- Same body as before plus p_category. Dropping the old signature keeps a single function.
drop function if exists public.save_album(uuid, text, text, text, text, date, text, uuid[], uuid, timestamptz, integer);
create or replace function public.save_album(
  p_id uuid, p_title_en text, p_title_kn text, p_description_en text, p_description_kn text,
  p_event_date date, p_publication_status text, p_media_ids uuid[], p_cover_id uuid,
  p_expected_updated_at timestamptz default null, p_display_order integer default null,
  p_category text default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_updated timestamptz;
  v_media uuid[] := coalesce(p_media_ids, '{}');
begin
  if v_id is null then
    insert into public.albums (title_en,title_kn,description_en,description_kn,event_date,
      publication_status,display_order,category)
    values (p_title_en,p_title_kn,p_description_en,p_description_kn,p_event_date,
      p_publication_status,coalesce(p_display_order,0),p_category) returning id into v_id;
  else
    select updated_at into v_updated from public.albums where id = v_id and deleted_at is null for update;
    if not found then raise exception 'Album not found' using errcode = 'P0002'; end if;
    if v_updated is distinct from p_expected_updated_at then
      raise exception 'Someone else changed this album. Reload the page and try again.' using errcode = '22023';
    end if;
    update public.albums set title_en = p_title_en, title_kn = p_title_kn,
      description_en = p_description_en, description_kn = p_description_kn,
      event_date = p_event_date, publication_status = p_publication_status,
      display_order = coalesce(p_display_order,display_order), category = p_category where id = v_id;
  end if;
  delete from public.album_media where album_id = v_id and media_id <> all(v_media);
  insert into public.album_media as am (album_id,media_id,display_order)
    select v_id,m.id,m.position - 1 from unnest(v_media) with ordinality m(id,position)
    on conflict (album_id,media_id) do update set display_order = excluded.display_order
    where am.display_order <> excluded.display_order;
  update public.albums set cover_image_id = p_cover_id
    where id = v_id and cover_image_id is distinct from p_cover_id;
  return v_id;
end;
$$;
revoke all on function public.save_album from public, anon, authenticated, service_role;
grant execute on function public.save_album to authenticated;


notify pgrst, 'reload schema';

do $verify$
declare
  album_rpc oid := to_regprocedure('public.save_album(uuid,text,text,text,text,date,text,uuid[],uuid,timestamptz,integer,text)');
  col record;
begin
  if not exists (
    select 1 from pg_index
    where indexrelid = to_regclass('public.media_active_bucket_sha256_uidx')
      and indrelid = 'public.media'::regclass and indisunique and indisvalid
      and indnkeyatts = 2 and pg_get_indexdef(indexrelid, 1, true) = 'bucket_name'
      and pg_get_indexdef(indexrelid, 2, true) = 'sha256'
      and pg_get_expr(indpred, indrelid) =
        $predicate$((deleted_at IS NULL) AND (sha256 IS NOT NULL) AND (bucket_name = ANY (ARRAY['public-portfolio'::text, 'profile-images'::text, 'website-assets'::text])))$predicate$
  ) then
    raise exception 'Missing or incorrect active media SHA256 index';
  end if;

  if not exists (
    select 1 from pg_trigger
    where tgrelid = 'public.complaints'::regclass and tgname = 'complaints_prepare'
      and tgenabled in ('O','A') and tgfoid = 'app_private.prepare_complaint()'::regprocedure
  ) then
    raise exception 'Missing or disabled complaint numbering trigger';
  end if;

  for col in select * from (values
    ('public.albums','category'), ('public.media','location_en'), ('public.media','location_kn')
  ) as required(tbl, name) loop
    if not exists (
      select 1 from pg_attribute a join pg_constraint c
        on c.conrelid = a.attrelid and c.conkey = array[a.attnum]
      where a.attrelid = col.tbl::regclass and a.attname = col.name
        and a.atttypid = 'text'::regtype and not a.attisdropped
        and c.contype = 'c' and c.convalidated
    ) or not has_column_privilege('anon', col.tbl, col.name, 'SELECT') then
      raise exception 'Check column, constraint and anon SELECT on %.%', col.tbl, col.name;
    end if;
  end loop;

  if (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
      and proname = 'save_album') <> 1 or not exists (
    select 1 from pg_proc where oid = album_rpc and proargnames[12] = 'p_category'
      and not prosecdef and has_function_privilege('authenticated', oid, 'EXECUTE')
      and not has_function_privilege('anon', oid, 'EXECUTE')
      and not has_function_privilege('service_role', oid, 'EXECUTE')
  ) then
    raise exception 'Check save_album signature, overloads and execution privileges';
  end if;
end;
$verify$;

commit;

/*
Manual rollback. Dropping these columns permanently loses category and location
values entered afterwards. Back them up first. Run the SQL inside this comment.
begin;
drop function if exists public.save_album(uuid,text,text,text,text,date,text,uuid[],uuid,timestamptz,integer,text);

create function public.save_album(
  p_id uuid, p_title_en text, p_title_kn text, p_description_en text, p_description_kn text,
  p_event_date date, p_publication_status text, p_media_ids uuid[], p_cover_id uuid,
  p_expected_updated_at timestamptz default null, p_display_order integer default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_updated timestamptz;
  v_media uuid[] := coalesce(p_media_ids, '{}');
begin
  if v_id is null then
    insert into public.albums (title_en,title_kn,description_en,description_kn,event_date,
      publication_status,display_order)
    values (p_title_en,p_title_kn,p_description_en,p_description_kn,p_event_date,
      p_publication_status,coalesce(p_display_order,0)) returning id into v_id;
  else
    select updated_at into v_updated from public.albums where id = v_id and deleted_at is null for update;
    if not found then raise exception 'Album not found' using errcode = 'P0002'; end if;
    if v_updated is distinct from p_expected_updated_at then
      raise exception 'Someone else changed this album. Reload the page and try again.' using errcode = '22023';
    end if;
    update public.albums set title_en = p_title_en, title_kn = p_title_kn,
      description_en = p_description_en, description_kn = p_description_kn,
      event_date = p_event_date, publication_status = p_publication_status,
      display_order = coalesce(p_display_order,display_order) where id = v_id;
  end if;
  delete from public.album_media where album_id = v_id and media_id <> all(v_media);
  insert into public.album_media as am (album_id,media_id,display_order)
    select v_id,m.id,m.position - 1 from unnest(v_media) with ordinality m(id,position)
    on conflict (album_id,media_id) do update set display_order = excluded.display_order
    where am.display_order <> excluded.display_order;
  update public.albums set cover_image_id = p_cover_id
    where id = v_id and cover_image_id is distinct from p_cover_id;
  return v_id;
end;
$$;
revoke all on function public.save_album from public, anon, authenticated, service_role;
grant execute on function public.save_album to authenticated;

alter table public.albums drop column if exists category;
alter table public.media drop column if exists location_en, drop column if exists location_kn;

-- Remove the inner comment delimiters ONLY if 200 was absent before first use.
-- If its prior state is unknown, leave this section commented.
/*
drop index if exists public.media_active_bucket_sha256_uidx;

create or replace function app_private.prepare_complaint() returns trigger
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


*/
notify pgrst, 'reload schema';
commit;
*/
