-- Website configuration, publications and notifications.
create table public.site_settings (
  id smallint primary key default 1 check (id = 1),
  website_name_en text,
  website_name_kn text,
  logo_media_id uuid references public.media (id) on delete restrict,
  footer_logo_media_id uuid references public.media (id) on delete restrict,
  office_address_en text,
  office_address_kn text,
  contact_phone text,
  contact_email text,
  social_links jsonb not null default '{}'::jsonb check (jsonb_typeof(social_links) = 'object'),
  office_timings_en text,
  office_timings_kn text,
  map_latitude double precision check (map_latitude between -90 and 90),
  map_longitude double precision check (map_longitude between -180 and 180),
  seo_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(seo_metadata) = 'object'),
  default_language text not null default 'kn' check (default_language in ('en', 'kn')),
  updated_at timestamptz not null default now()
);
create index site_settings_logo_idx on public.site_settings (logo_media_id);
create index site_settings_footer_logo_idx on public.site_settings (footer_logo_media_id);

create table public.hero_sections (
  id uuid primary key default gen_random_uuid(),
  heading_en text,
  heading_kn text,
  description_en text,
  description_kn text,
  media_id uuid references public.media (id) on delete restrict,
  primary_cta_label_en text,
  primary_cta_label_kn text,
  secondary_cta_label_en text,
  secondary_cta_label_kn text,
  display_order integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index hero_sections_active_idx on public.hero_sections (display_order) where is_active;
create index hero_sections_media_idx on public.hero_sections (media_id);

create table public.about_sections (
  id uuid primary key default gen_random_uuid(),
  biography_en text,
  biography_kn text,
  personal_media_id uuid references public.media (id) on delete restrict,
  son_media_id uuid references public.media (id) on delete restrict,
  service_journey_en text,
  service_journey_kn text,
  vision_en text,
  vision_kn text,
  display_order integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index about_sections_active_idx on public.about_sections (display_order) where is_active;
create index about_sections_personal_media_idx on public.about_sections (personal_media_id);
create index about_sections_son_media_idx on public.about_sections (son_media_id);

create table public.publications (
  id uuid primary key default gen_random_uuid(),
  title_en text,
  title_kn text,
  description_en text,
  description_kn text,
  cover_media_id uuid references public.media (id) on delete restrict,
  pdf_storage_path text check (pdf_storage_path not like '%..%'),
  publication_status text not null default 'draft'
    check (publication_status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(btrim(title_en), '') <> '' or coalesce(btrim(title_kn), '') <> '')
);
create index publications_status_idx on public.publications (publication_status, published_at desc);
create index publications_cover_idx on public.publications (cover_media_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid references public.profiles (id) on delete cascade,
  complaint_id uuid references public.complaints (id) on delete cascade,
  channel text not null check (channel in ('in_app', 'sms', 'email', 'whatsapp')),
  notification_type text not null,
  delivery_status text not null default 'pending'
    check (delivery_status in ('pending', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  check (recipient_id is not null or complaint_id is not null)
);
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_complaint_idx on public.notifications (complaint_id);
create index notifications_pending_idx on public.notifications (created_at)
  where delivery_status = 'pending';

create function app_private.prepare_publication() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.publication_status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

-- Images still in use cannot be soft-deleted (hard delete is blocked by the foreign keys).
-- A media row never moves to another file; replacing an image means a new row.
create function app_private.guard_media_removal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.bucket_name, new.storage_path) is distinct from (old.bucket_name, old.storage_path) then
    raise exception 'The stored file of a media record cannot be changed' using errcode = '22023';
  end if;
  if new.deleted_at is not null and old.deleted_at is null and (
       exists (select 1 from public.post_media where media_id = old.id)
    or exists (select 1 from public.hero_sections where media_id = old.id)
    or exists (select 1 from public.about_sections where old.id in (personal_media_id, son_media_id))
    or exists (select 1 from public.publications where cover_media_id = old.id)
    or exists (select 1 from public.site_settings where old.id in (logo_media_id, footer_logo_media_id))
  ) then
    raise exception 'This image is still in use' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger media_guard_removal before update on public.media
  for each row execute function app_private.guard_media_removal();
create trigger publications_prepare before insert or update on public.publications
  for each row execute function app_private.prepare_publication();
create trigger site_settings_set_updated_at before update on public.site_settings
  for each row execute function app_private.set_updated_at();
create trigger hero_sections_set_updated_at before update on public.hero_sections
  for each row execute function app_private.set_updated_at();
create trigger about_sections_set_updated_at before update on public.about_sections
  for each row execute function app_private.set_updated_at();
create trigger publications_set_updated_at before update on public.publications
  for each row execute function app_private.set_updated_at();
create trigger site_settings_audit after insert or update or delete on public.site_settings
  for each row execute function app_private.audit_content();
create trigger hero_sections_audit after insert or update or delete on public.hero_sections
  for each row execute function app_private.audit_content();
create trigger about_sections_audit after insert or update or delete on public.about_sections
  for each row execute function app_private.audit_content();
create trigger publications_audit after insert or update or delete on public.publications
  for each row execute function app_private.audit_content();
