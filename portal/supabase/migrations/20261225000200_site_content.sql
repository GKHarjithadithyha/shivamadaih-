alter table public.publications
  add column language text not null default 'kn' check (language in ('kn','en')),
  add column author_en text, add column author_kn text, add column published_on date,
  add column pdf_original_filename text, add column pdf_file_size bigint check (pdf_file_size > 0),
  add column allow_download boolean not null default true,
  add column download_count integer not null default 0 check (download_count >= 0),
  add column display_order integer not null default 0 check (display_order >= 0),
  add column created_by uuid references public.profiles on delete set null,
  add column updated_by uuid references public.profiles on delete set null,
  add column deleted_at timestamptz;
alter policy publications_public_read on public.publications
  using (publication_status = 'published' and deleted_at is null);
revoke select on public.publications from anon;
grant select (id,title_en,title_kn,description_en,description_kn,cover_media_id,pdf_storage_path,
  publication_status,published_at,created_at,updated_at,language,author_en,author_kn,published_on,
  pdf_original_filename,pdf_file_size,allow_download,download_count,display_order,deleted_at)
  on public.publications to anon;

create function public.record_publication_download(id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.publications p set download_count = p.download_count + 1
  where p.id = $1 and p.publication_status = 'published' and p.allow_download and p.deleted_at is null;
$$;
revoke all on function public.record_publication_download from public, anon, authenticated, service_role;
grant execute on function public.record_publication_download to anon, authenticated;

create table public.news (
  id uuid primary key default gen_random_uuid(),
  title_en text, title_kn text, description_en text, description_kn text,
  category text not null check (category in
    ('newspaper','press_release','announcement','interview','video','social_media')),
  news_date date not null, source_name text,
  source_url text check (source_url ~* '^https?://[^/[:space:]?#]+[^[:space:]]*$'),
  cover_image_id uuid references public.media on delete restrict,
  publication_status text not null default 'draft'
    check (publication_status in ('draft','published','archived')),
  published_at timestamptz, deleted_at timestamptz,
  created_by uuid references public.profiles on delete set null,
  updated_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(btrim(title_en),'') <> '' or coalesce(btrim(title_kn),'') <> '')
);
create index news_cover_idx on public.news (cover_image_id);
create policy news_public_read on public.news for select to anon
  using (publication_status = 'published' and deleted_at is null);
create trigger news_prepare before insert or update on public.news
  for each row execute function app_private.prepare_publication();

create table public.albums (
  id uuid primary key default gen_random_uuid(),
  title_en text, title_kn text, description_en text, description_kn text,
  event_date date, display_order integer not null default 0 check (display_order >= 0),
  cover_image_id uuid,
  publication_status text not null default 'draft'
    check (publication_status in ('draft','published','archived')),
  published_at timestamptz, deleted_at timestamptz,
  created_by uuid references public.profiles on delete set null,
  updated_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(btrim(title_en),'') <> '' or coalesce(btrim(title_kn),'') <> '')
);
create index albums_cover_idx on public.albums (cover_image_id);
create policy albums_public_read on public.albums for select to anon
  using (publication_status = 'published' and deleted_at is null);
create trigger albums_prepare before insert or update on public.albums
  for each row execute function app_private.prepare_publication();

create table public.album_media (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references public.albums on delete cascade,
  media_id uuid not null references public.media on delete restrict,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),
  unique (album_id, media_id)
);
create index album_media_media_idx on public.album_media (media_id);
alter table public.albums add constraint albums_cover_is_attached_fk
  foreign key (id, cover_image_id) references public.album_media (album_id, media_id)
  on delete set null (cover_image_id) deferrable initially immediate;

create table public.constituency_profile (
  id smallint primary key default 1 check (id = 1),
  name_en text, name_kn text, overview_en text, overview_kn text,
  villages_wards_en text, villages_wards_kn text, institutions_en text, institutions_kn text,
  infrastructure_en text, infrastructure_kn text, is_public boolean not null default false,
  updated_by uuid references public.profiles on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.constituency_profile default values;
create index constituency_profile_updated_by_idx on public.constituency_profile (updated_by);
create table public.constituency_stats (
  id uuid primary key default gen_random_uuid(),
  label_en text not null check (btrim(label_en) <> ''), label_kn text,
  value text not null check (btrim(value) <> ''), source text not null check (btrim(source) <> ''),
  verified_on date not null, display_order integer not null default 0 check (display_order >= 0),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Remove any platform default grants before allowing specific public columns.
alter table public.news enable row level security;
revoke all on public.news from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.news to authenticated, service_role;
create policy news_staff on public.news for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create trigger news_audit after insert or update or delete on public.news
  for each row execute function app_private.audit_content();
create trigger news_set_updated_at before update on public.news
  for each row execute function app_private.set_updated_at();

alter table public.albums enable row level security;
revoke all on public.albums from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.albums to authenticated, service_role;
create policy albums_staff on public.albums for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create trigger albums_audit after insert or update or delete on public.albums
  for each row execute function app_private.audit_content();
create trigger albums_set_updated_at before update on public.albums
  for each row execute function app_private.set_updated_at();

alter table public.album_media enable row level security;
revoke all on public.album_media from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.album_media to authenticated, service_role;
create policy album_media_staff on public.album_media for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create trigger album_media_audit after insert or update or delete on public.album_media
  for each row execute function app_private.audit_content();


alter table public.constituency_profile enable row level security;
revoke all on public.constituency_profile from public, anon, authenticated, service_role;
grant select, insert, update on public.constituency_profile to authenticated, service_role;
create policy constituency_profile_staff on public.constituency_profile for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create trigger constituency_profile_audit after insert or update or delete on public.constituency_profile
  for each row execute function app_private.audit_content();
create trigger constituency_profile_set_updated_at before update on public.constituency_profile
  for each row execute function app_private.set_updated_at();

alter table public.constituency_stats enable row level security;
revoke all on public.constituency_stats from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.constituency_stats to authenticated, service_role;
create policy constituency_stats_staff on public.constituency_stats for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create trigger constituency_stats_audit after insert or update or delete on public.constituency_stats
  for each row execute function app_private.audit_content();
create trigger constituency_stats_set_updated_at before update on public.constituency_stats
  for each row execute function app_private.set_updated_at();

grant select (id,title_en,title_kn,description_en,description_kn,cover_image_id,publication_status,
  published_at,deleted_at,created_at,updated_at,category,news_date,source_name,source_url)
  on public.news to anon;
grant select (id,title_en,title_kn,description_en,description_kn,cover_image_id,publication_status,
  published_at,deleted_at,created_at,updated_at,event_date,display_order)
  on public.albums to anon;
grant select on public.album_media, public.constituency_stats to anon;
grant select (id,name_en,name_kn,overview_en,overview_kn,villages_wards_en,villages_wards_kn,
  institutions_en,institutions_kn,infrastructure_en,infrastructure_kn,is_public,updated_at)
  on public.constituency_profile to anon;
create policy constituency_profile_public_read on public.constituency_profile for select to anon using (is_public);
create policy constituency_stats_public_read on public.constituency_stats for select to anon using (is_public);

create function app_private.content_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name <> 'constituency_profile' then
    if tg_op = 'INSERT' then new.created_by := coalesce(auth.uid(), new.created_by);
    else new.created_by := old.created_by;
    end if;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;
revoke all on function app_private.content_author from public, anon, authenticated, service_role;
create index news_created_by_idx on public.news (created_by);
create index news_updated_by_idx on public.news (updated_by);
create trigger news_author before insert or update on public.news
  for each row execute function app_private.content_author();
create index albums_created_by_idx on public.albums (created_by);
create index albums_updated_by_idx on public.albums (updated_by);
create trigger albums_author before insert or update on public.albums
  for each row execute function app_private.content_author();
create index publications_created_by_idx on public.publications (created_by);
create index publications_updated_by_idx on public.publications (updated_by);
create trigger publications_author before insert or update on public.publications
  for each row execute function app_private.content_author();

create trigger constituency_profile_author before insert or update on public.constituency_profile
  for each row execute function app_private.content_author();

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
