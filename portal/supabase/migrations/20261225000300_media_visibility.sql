-- Avoid circular RLS between media and its two attachment tables.
create function app_private.approved_photo(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.media where id = p_id and deleted_at is null
    and bucket_name <> 'original-photos' and approval_status = 'approved');
$$;
revoke all on function app_private.approved_photo from public, anon, authenticated, service_role;
grant execute on function app_private.approved_photo to anon;

create policy album_media_public_read on public.album_media for select to anon
  using (exists (select from public.albums a where a.id = album_id)
    and app_private.approved_photo(media_id));
alter policy post_media_public_read on public.post_media
  using (exists (select from public.posts p where p.id = post_id)
    and app_private.approved_photo(media_id));
alter policy media_public_read on public.media using (
  approval_status = 'approved' and deleted_at is null and bucket_name <> 'original-photos' and (
    exists (select from public.post_media x where x.media_id = media.id)
    or exists (select from public.album_media x where x.media_id = media.id)
    or exists (select from public.news x where x.cover_image_id = media.id)
    or exists (select from public.hero_sections x where x.media_id = media.id)
    or exists (select from public.about_sections x where media.id in (x.personal_media_id, x.son_media_id))
    or exists (select from public.publications x where x.cover_media_id = media.id)
    or exists (select from public.site_settings x where media.id in (x.logo_media_id, x.footer_logo_media_id))
  ));

create or replace function app_private.guard_media_removal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.bucket_name, new.storage_path) is distinct from (old.bucket_name, old.storage_path) then
    raise exception 'The stored file of a media record cannot be changed' using errcode = '22023';
  end if;
  if new.deleted_at is not null and old.deleted_at is null and (
       exists (select 1 from public.post_media where media_id = old.id)
    or exists (select 1 from public.album_media where media_id = old.id)
    or exists (select 1 from public.news where cover_image_id = old.id)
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


-- Count every occupied slot, including drafts and retained soft-deleted references.
create function public.media_usage()
returns table (media_id uuid, post_media bigint, album_media bigint, news_covers bigint,
  publication_covers bigint, hero bigint, about bigint, site_logos bigint, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not app_private.has_permission('media.manage') then
    raise exception 'Media permission required' using errcode = '42501';
  end if;
  return query
    with refs as (
      select x.media_id as mid, 1 as kind from public.post_media x
      union all select x.media_id, 2 from public.album_media x
      union all select cover_image_id, 3 from public.news
      union all select cover_media_id, 4 from public.publications
      union all select x.media_id, 5 from public.hero_sections x
      union all select personal_media_id, 6 from public.about_sections
      union all select son_media_id, 6 from public.about_sections
      union all select logo_media_id, 7 from public.site_settings
      union all select footer_logo_media_id, 7 from public.site_settings
    )
    select m.id, count(*) filter (where kind = 1), count(*) filter (where kind = 2),
      count(*) filter (where kind = 3), count(*) filter (where kind = 4),
      count(*) filter (where kind = 5), count(*) filter (where kind = 6),
      count(*) filter (where kind = 7), count(r.mid)
    from public.media m left join refs r on r.mid = m.id group by m.id;
end;
$$;
revoke all on function public.media_usage from public, anon, authenticated, service_role;
grant execute on function public.media_usage to authenticated;
