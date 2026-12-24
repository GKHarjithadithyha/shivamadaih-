-- Run after schema.sql. Provision the sole administrator separately.
begin;
create table if not exists public.portal_owner (
 singleton boolean primary key default true check(singleton),
 user_id uuid not null references auth.users(id) on delete cascade
);
alter table public.portal_owner enable row level security;
revoke all on public.portal_owner from public,anon,authenticated;
create or replace function public.is_portal_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(auth.jwt()->>'aal'='aal2',false)
 and exists(select 1 from public.portal_owner where user_id=auth.uid())
$$;
revoke all on function public.is_portal_admin() from public,anon;
grant execute on function public.is_portal_admin() to authenticated;
grant select,insert,update,delete on public.records to authenticated;
drop policy if exists office_owner on public.records;
create policy office_owner on public.records for all to authenticated
using ((select public.is_portal_admin())) with check ((select public.is_portal_admin()));
drop policy if exists office_books on storage.objects;
create policy office_books on storage.objects for all to authenticated
using (bucket_id='publications' and (select public.is_portal_admin()))
with check (bucket_id='publications' and (select public.is_portal_admin()));
commit;

