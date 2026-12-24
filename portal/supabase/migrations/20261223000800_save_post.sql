-- Saves a post with its photographs, cover and tags in one transaction, and can complete
-- a project in the same step. Runs as the caller, so Row Level Security still decides.
create function public.save_post(
  p_id uuid, p_category text, p_project_status text,
  p_title_en text, p_title_kn text, p_description_en text, p_description_kn text,
  p_publication_status text, p_is_featured boolean,
  p_media_ids uuid[], p_cover_id uuid, p_tag_ids uuid[],
  p_slug text default null, p_expected_updated_at timestamptz default null,
  p_complete_publish boolean default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_post public.posts;
  v_media uuid[] := coalesce(p_media_ids, '{}');
  v_tags uuid[] := coalesce(p_tag_ids, '{}');
begin
  if v_id is null then
    insert into public.posts (category, project_status, title_en, title_kn, description_en,
      description_kn, publication_status, is_featured, slug)
    values (p_category, p_project_status, p_title_en, p_title_kn, p_description_en,
      p_description_kn, p_publication_status, p_is_featured,
      coalesce(p_slug, gen_random_uuid()::text))
    returning id into v_id;
  else
    select * into v_post from public.posts p where p.id = v_id and p.deleted_at is null for update;
    if not found or v_post.category <> p_category then
      raise exception 'This entry no longer exists' using errcode = 'P0002';
    end if;
    if v_post.updated_at is distinct from p_expected_updated_at then
      raise exception 'Someone else changed this entry. Reload the page and try again.'
        using errcode = '22023';
    end if;
    update public.posts p set
      project_status = p_project_status, title_en = p_title_en, title_kn = p_title_kn,
      description_en = p_description_en, description_kn = p_description_kn,
      publication_status = p_publication_status, is_featured = p_is_featured
    where p.id = v_id;
  end if;

  -- Only real differences are written, so unchanged photographs keep their rows.
  delete from public.post_media pm where pm.post_id = v_id and pm.media_id <> all (v_media);
  insert into public.post_media as pm (post_id, media_id, display_order)
    select v_id, m.id, m.position - 1 from unnest(v_media) with ordinality m(id, position)
    on conflict (post_id, media_id) do update set display_order = excluded.display_order
      where pm.display_order <> excluded.display_order;
  update public.posts p set cover_image_id = p_cover_id
    where p.id = v_id and p.cover_image_id is distinct from p_cover_id;

  delete from public.post_tags pt where pt.post_id = v_id and pt.tag_id <> all (v_tags);
  insert into public.post_tags (post_id, tag_id)
    select v_id, t.id from unnest(v_tags) t(id) on conflict do nothing;

  if p_complete_publish is not null then
    perform public.complete_project(v_id, p_complete_publish);
  end if;
  return v_id;
end;
$$;

revoke all on function public.save_post(uuid, text, text, text, text, text, text, text, boolean,
  uuid[], uuid, uuid[], text, timestamptz, boolean) from public, anon, authenticated, service_role;
grant execute on function public.save_post(uuid, text, text, text, text, text, text, text, boolean,
  uuid[], uuid, uuid[], text, timestamptz, boolean) to authenticated;
