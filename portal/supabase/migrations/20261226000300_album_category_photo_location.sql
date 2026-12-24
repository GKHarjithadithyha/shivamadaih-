-- An album can be shown as a photo strip in one public section, and each photo can name its place.
alter table public.albums
  add column category text check (category in ('development_work','function_inauguration','public_meeting'));
alter table public.media
  add column location_en text check (char_length(location_en) <= 300),
  add column location_kn text check (char_length(location_kn) <= 300);

-- Public reads use column grants, so new columns are hidden until granted.
grant select (category) on public.albums to anon;
grant select (location_en, location_kn) on public.media to anon;

-- Same body as before plus p_category. Dropping the old signature keeps a single function.
drop function public.save_album(uuid, text, text, text, text, date, text, uuid[], uuid, timestamptz, integer);
create function public.save_album(
  p_id uuid, p_title_en text, p_title_kn text, p_description_en text, p_description_kn text,
  p_event_date date, p_publication_status text, p_media_ids uuid[], p_cover_id uuid,
  p_expected_updated_at timestamptz default null, p_display_order integer default null,
  p_category text default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_updated timestamptz;
  v_media uuid[] := coalesce(p_media_ids, '{}');
begin
  if v_id is null then
    insert into public.albums (title_en,title_kn,description_en,description_kn,event_date,
      publication_status,display_order,category)
    values (p_title_en,p_title_kn,p_description_en,p_description_kn,p_event_date,
      p_publication_status,coalesce(p_display_order,0),p_category) returning id into v_id;
  else
    select updated_at into v_updated from public.albums where id = v_id and deleted_at is null for update;
    if not found then raise exception 'Album not found' using errcode = 'P0002'; end if;
    if v_updated is distinct from p_expected_updated_at then
      raise exception 'Someone else changed this album. Reload the page and try again.' using errcode = '22023';
    end if;
    update public.albums set title_en = p_title_en, title_kn = p_title_kn,
      description_en = p_description_en, description_kn = p_description_kn,
      event_date = p_event_date, publication_status = p_publication_status,
      display_order = coalesce(p_display_order,display_order), category = p_category where id = v_id;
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
