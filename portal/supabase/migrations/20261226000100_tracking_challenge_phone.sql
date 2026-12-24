-- Twilio Verify checks the code against the mobile number, so the backend needs the number that
-- an open challenge was created for. It comes from the database, never from the request.
-- Expiry, the five tries and single use stay in verify_tracking_challenge.

create function public.get_tracking_challenge_phone(p_id uuid)
returns text
language sql stable security definer set search_path = '' as $$
  select c.phone from app_private.tracking_challenges t
  join public.complaints c on c.id = t.complaint_id
  where t.id = p_id and t.session_hash is null and t.attempts < 5 and t.expires_at > now();
$$;

revoke all on function public.get_tracking_challenge_phone(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.get_tracking_challenge_phone(uuid) to service_role;
