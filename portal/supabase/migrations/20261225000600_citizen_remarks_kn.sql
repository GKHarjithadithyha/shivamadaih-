create or replace function public.get_complaint_for_citizen(p_complaint_number text, p_verified_phone text)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'complaint_number', c.complaint_number,
    'status', c.status,
    'created_at', c.created_at,
    'external_reference', c.external_reference,
    'resolution_notes', c.resolution_notes,
    'timeline', (select jsonb_agg(jsonb_build_object(
                   'status', h.new_status, 'remarks', h.public_remarks,
                   'remarks_kn', h.public_remarks_kn, 'at', h.created_at)
                   order by h.created_at, h.id)
                 from public.complaint_history h where h.complaint_id = c.id))
  from public.complaints c
  where c.complaint_number = p_complaint_number and c.phone = p_verified_phone;
$$;

revoke execute on function public.get_complaint_for_citizen(text, text) from public, anon, authenticated;
grant execute on function public.get_complaint_for_citizen(text, text) to service_role;
