-- Portfolio posts, tags, media, and project completion.
create table public.media (
  id uuid primary key default gen_random_uuid(),
  -- Complaint evidence buckets are deliberately not allowed here.
  bucket_name text not null check (bucket_name in
    ('public-portfolio', 'profile-images', 'website-assets', 'publications', 'original-photos')),
  storage_path text not null check (btrim(storage_path) <> '' and storage_path not like '%..%'),
  original_filename text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size bigint not null check (file_size > 0),
  width integer check (width > 0),
  height integer check (height > 0),
  alt_text_en text,
  alt_text_kn text,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (bucket_name, storage_path)
);
create index media_uploaded_by_idx on public.media (uploaded_by);
create index media_created_at_idx on public.media (created_at desc) where deleted_at is null;

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in
    ('development_work', 'function_inauguration', 'public_meeting')),
  title_en text,
  title_kn text,
  description_en text,
  description_kn text,
  slug text not null unique default gen_random_uuid()::text
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived')),
  project_status text check (project_status in ('upcoming', 'in_progress', 'completed')),
  cover_image_id uuid,
  is_featured boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  completed_at timestamptz,
  deleted_at timestamptz,
  check (coalesce(btrim(title_en), '') <> '' or coalesce(btrim(title_kn), '') <> ''),
  check ((category = 'development_work') = (project_status is not null))
);
create index posts_listing_idx
  on public.posts (category, project_status, published_at desc)
  where publication_status = 'published' and deleted_at is null;
create index posts_publication_status_idx on public.posts (publication_status);
create index posts_featured_idx on public.posts (is_featured) where is_featured;
create index posts_cover_image_id_idx on public.posts (cover_image_id);
create index posts_created_by_idx on public.posts (created_by);
create index posts_updated_by_idx on public.posts (updated_by);

create table public.post_media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  media_id uuid not null references public.media (id) on delete restrict,
  display_order integer not null default 0 check (display_order >= 0),
  created_at timestamptz not null default now(),
  unique (post_id, media_id)
);
create index post_media_order_idx on public.post_media (post_id, display_order);
create index post_media_media_id_idx on public.post_media (media_id);

-- The cover must be one of the post's own photographs; removing that photograph clears it.
alter table public.posts add constraint posts_cover_is_attached_fk
  foreign key (id, cover_image_id) references public.post_media (post_id, media_id)
  on delete set null (cover_image_id) deferrable initially immediate;

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (btrim(name_en) <> ''),
  name_kn text,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.post_tags (
  post_id uuid not null references public.posts (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);
create index post_tags_tag_id_idx on public.post_tags (tag_id);

create function app_private.prepare_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  else
    new.created_by := old.created_by;
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  if new.publication_status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  if new.project_status = 'completed' then
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;
  return new;
end;
$$;

create function app_private.audit_content() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_action text;
begin
  v_action := case
    when tg_op = 'DELETE' then 'content.deleted'
    when v_new ->> 'deleted_at' is not null and v_old ->> 'deleted_at' is null then 'content.deleted'
    when v_new ->> 'publication_status' = 'published'
         and v_old ->> 'publication_status' is distinct from 'published' then 'content.published'
    when tg_op = 'INSERT' then 'content.created'
    else 'content.updated'
  end;
  perform app_private.write_audit(
    v_action, tg_table_name,
    case when v_row ->> 'id' ~ '^[0-9a-f-]{36}$' then (v_row ->> 'id')::uuid end,
    jsonb_strip_nulls(jsonb_build_object('publication_status', v_row ->> 'publication_status')));
  return null;
end;
$$;

create trigger posts_prepare before insert or update on public.posts
  for each row execute function app_private.prepare_post();
create trigger posts_set_updated_at before update on public.posts
  for each row execute function app_private.set_updated_at();
create trigger posts_audit after insert or update or delete on public.posts
  for each row execute function app_private.audit_content();

create function public.complete_project(project_id uuid, publish_now boolean)
returns public.posts
language plpgsql security definer set search_path = '' as $$
declare
  v_post public.posts;
begin
  if not app_private.has_permission('content.manage') then
    raise exception 'Not authorised to complete projects' using errcode = '42501';
  end if;
  if publish_now is null then
    raise exception 'publish_now is required' using errcode = '22004';
  end if;

  select * into v_post from public.posts p
  where p.id = project_id and p.deleted_at is null for update;
  if not found then
    raise exception 'Project not found' using errcode = 'P0002';
  end if;
  if v_post.category <> 'development_work'
     or v_post.project_status not in ('upcoming', 'in_progress') then
    raise exception 'Only an upcoming or in-progress project can be completed' using errcode = '22023';
  end if;

  update public.posts p set
    project_status = 'completed',
    completed_at = now(),
    publication_status = case when publish_now then 'published' else 'draft' end,
    published_at = case when publish_now then now() end
  where p.id = project_id
  returning * into v_post;

  perform app_private.write_audit('project.completed', 'posts', project_id,
    jsonb_build_object('published', publish_now));
  return v_post;
end;
$$;

create trigger post_media_audit after insert or update or delete on public.post_media
  for each row execute function app_private.audit_content();
