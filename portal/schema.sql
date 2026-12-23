create table if not exists public.office_roles (
 id uuid primary key references auth.users on delete cascade,
 role text not null check (role in ('admin','staff'))
);
create table if not exists public.records (
 kind text not null check (kind in ('images','albums','tickets','profile','projects','news','audit')),
 id text not null, body jsonb not null, primary key(kind,id)
);
create table if not exists public.rate_limits (
 token text primary key, period timestamptz not null, hits int not null
);
alter table public.records enable row level security;
alter table public.office_roles enable row level security;
alter table public.rate_limits enable row level security;
revoke all on public.records,public.office_roles,public.rate_limits from anon,authenticated;
grant select,insert,update on public.records,public.office_roles,public.rate_limits to service_role;
create or replace function public.permit_request(bucket text,cap int) returns boolean
language plpgsql security invoker set search_path=public as $$
declare counter int;
begin
 insert into rate_limits values(bucket,date_trunc('minute',now()),1)
 on conflict(token) do update set
 hits=case when rate_limits.period=excluded.period then rate_limits.hits+1 else 1 end,
 period=excluded.period returning hits into counter;
 return counter<=cap;
end $$;
revoke execute on function public.permit_request(text,int) from public,anon,authenticated;
grant execute on function public.permit_request(text,int) to service_role;
alter table public.office_roles drop constraint if exists office_roles_role_check;
alter table public.office_roles add constraint office_roles_role_check check(role in ('admin','editor','officer','staff','editor+officer'));
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check check(kind in ('images','albums','tickets','profile','projects','news','audit','posts','departments','books','settings','challenges'));
grant delete on public.office_roles,public.records to service_role;
insert into storage.buckets (id,name,public) values ('publications','publications',false) on conflict (id) do nothing;
