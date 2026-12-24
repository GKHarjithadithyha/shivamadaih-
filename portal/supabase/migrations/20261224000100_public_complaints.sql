-- Public complaint form and tracking: department names, approved stories, rate limits, mobile codes.

-- Names only. Contacts, email and jurisdiction stay with staff.
create function public.get_public_departments()
returns table (id uuid, name_en text, name_kn text)
language sql stable security definer set search_path = '' as $$
  select d.id, d.name_en, d.name_kn from public.departments d where d.is_active order by d.name_en;
$$;

-- Published posts that came from an approved complaint story. Never says which complaint.
create function public.get_public_story_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select cp.post_id from public.complaint_publications cp
  join public.posts p on p.id = cp.post_id
  where cp.approved_at is not null and p.publication_status = 'published' and p.deleted_at is null;
$$;

-- key_hash is a keyed hash made by the server; no address or phone number is stored here.
create table app_private.rate_limits (
  key_hash text primary key,
  hits integer not null,
  resets_at timestamptz not null
);
create index rate_limits_resets_at_idx on app_private.rate_limits (resets_at);

create table app_private.tracking_challenges (
  id uuid primary key,
  complaint_id uuid not null references public.complaints (id) on delete cascade,
  code_hash text not null,
  attempts smallint not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '5 minutes',
  session_hash text unique,
  session_expires_at timestamptz
);
create index tracking_challenges_complaint_idx on app_private.tracking_challenges (complaint_id);

alter table app_private.rate_limits enable row level security;
alter table app_private.tracking_challenges enable row level security;
revoke all on app_private.rate_limits, app_private.tracking_challenges
  from public, anon, authenticated, service_role;

-- Counts one use and says whether it is still within the limit. Safe under concurrency.
create function public.consume_rate_limit(p_key_hash text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  delete from app_private.rate_limits r where r.resets_at < now() and r.key_hash <> p_key_hash;
  insert into app_private.rate_limits as r (key_hash, hits, resets_at)
  values (p_key_hash, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (key_hash) do update set
    hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end
  returning r.hits into v_hits;
  return v_hits <= p_limit;
end;
$$;

-- Returns true only when the number and mobile match, so the backend knows whether to send a code.
-- At most five codes an hour per complaint. The backend must give the same answer either way.
create function public.create_tracking_challenge(
  p_id uuid, p_complaint_number text, p_phone text, p_code_hash text
) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_complaint uuid;
begin
  delete from app_private.tracking_challenges t where t.created_at < now() - interval '1 hour';
  -- The row lock keeps the hourly count right when requests arrive together.
  select c.id into v_complaint from public.complaints c
    where c.complaint_number = p_complaint_number and c.phone = p_phone for no key update;
  if v_complaint is null or (select count(*) from app_private.tracking_challenges t
                             where t.complaint_id = v_complaint) >= 5 then
    return false;
  end if;
  insert into app_private.tracking_challenges (id, complaint_id, code_hash)
    values (p_id, v_complaint, p_code_hash);
  return true;
end;
$$;

-- A code works once, for five minutes and at most five tries. Success opens a 15-minute session.
create function public.verify_tracking_challenge(p_id uuid, p_code_hash text, p_session_hash text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_code_hash text;
begin
  update app_private.tracking_challenges t set attempts = t.attempts + 1
    where t.id = p_id and t.session_hash is null and t.attempts < 5 and t.expires_at > now()
    returning t.code_hash into v_code_hash;
  if v_code_hash is null or v_code_hash is distinct from p_code_hash then
    return false;
  end if;
  update app_private.tracking_challenges t
    set session_hash = p_session_hash, session_expires_at = now() + interval '15 minutes'
    where t.id = p_id;
  return true;
end;
$$;

create function public.get_tracking_session(p_session_hash text)
returns table (complaint_id uuid, complaint_number text, phone text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.complaint_number, c.phone from app_private.tracking_challenges t
  join public.complaints c on c.id = t.complaint_id
  where t.session_hash = p_session_hash and t.session_expires_at > now();
$$;

revoke all on function
  public.get_public_departments(), public.get_public_story_ids(),
  public.consume_rate_limit(text, integer, integer),
  public.create_tracking_challenge(uuid, text, text, text),
  public.verify_tracking_challenge(uuid, text, text),
  public.get_tracking_session(text)
from public, anon, authenticated, service_role;
grant execute on function public.get_public_departments(), public.get_public_story_ids()
  to anon, service_role;
grant execute on function
  public.consume_rate_limit(text, integer, integer),
  public.create_tracking_challenge(uuid, text, text, text),
  public.verify_tracking_challenge(uuid, text, text),
  public.get_tracking_session(text)
to service_role;
