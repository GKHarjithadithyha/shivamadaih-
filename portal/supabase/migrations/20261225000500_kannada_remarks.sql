create or replace function app_private.record_complaint_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old_status text := case when tg_op = 'UPDATE' then old.status end;
  v_actor uuid := (select p.id from public.profiles p where p.id = auth.uid());
begin
  if tg_op = 'INSERT' or new.status <> old.status then
    insert into public.complaint_history
      (complaint_id, previous_status, new_status, public_remarks, public_remarks_kn,
       closure_type, internal_reason, duplicate_of, changed_by)
    values (new.id, v_old_status, new.status,
            nullif(current_setting('app.public_remarks', true), ''),
            nullif(current_setting('app.public_remarks_kn', true), ''),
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

drop function public.update_complaint_status(uuid,text,text);
create function public.update_complaint_status(
  p_complaint_id uuid, p_status text, p_public_remarks text default null,
  p_public_remarks_kn text default null
) returns public.complaints
language plpgsql security definer set search_path = '' as $$
declare
  v_row public.complaints;
begin
  if not app_private.can_access_complaint(p_complaint_id) then
    raise exception 'Not authorised for this complaint' using errcode = '42501';
  end if;
  perform set_config('app.public_remarks', coalesce(p_public_remarks, ''), true);
  perform set_config('app.public_remarks_kn', coalesce(p_public_remarks_kn, ''), true);
  update public.complaints c set status = p_status where c.id = p_complaint_id returning * into v_row;
  perform set_config('app.public_remarks', '', true);
  perform set_config('app.public_remarks_kn', '', true);
  return v_row;
end;
$$;
revoke all on function public.update_complaint_status(uuid,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.update_complaint_status(uuid,text,text,text) to authenticated;
