-- Simplified complaint workflow: received, under_review, in_progress (shown as Action Initiated),
-- action_taken, resolved. No status, transition or row is removed, so older complaints keep their
-- history and can move into the new steps, and the previous app version keeps working.
alter table public.complaints drop constraint complaints_status_check;
alter table public.complaints add constraint complaints_status_check check (status in
  ('received', 'under_review', 'forwarded', 'acknowledged', 'assigned',
   'in_progress', 'action_taken', 'resolved', 'closed', 'reopened'));

-- Same body as 20261226000200, with the action_taken transitions added.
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
    when 'under_review' then array['forwarded', 'assigned', 'in_progress', 'action_taken', 'resolved', 'closed']
    when 'forwarded'    then array['acknowledged', 'assigned', 'in_progress', 'action_taken', 'resolved', 'under_review']
    when 'acknowledged' then array['assigned', 'in_progress', 'action_taken', 'resolved']
    when 'assigned'     then array['in_progress', 'action_taken', 'forwarded', 'resolved']
    when 'in_progress'  then array['assigned', 'forwarded', 'action_taken', 'resolved']
    when 'action_taken' then array['resolved']
    when 'resolved'     then array['closed', 'reopened']
    when 'closed'       then array['reopened']
    when 'reopened'     then array['under_review', 'forwarded', 'assigned', 'in_progress', 'action_taken', 'resolved']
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
