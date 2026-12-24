alter table public.posts
  drop constraint posts_project_status_check,
  add constraint posts_project_status_check check (project_status in
    ('proposed','approved','upcoming','in_progress','completed')),
  add column location_en text, add column location_kn text,
  add column event_date date, add column start_date date, add column completion_date date,
  add column budget numeric(14,2) check (budget >= 0 and budget <> 'NaN'),
  add column source_url text check (source_url ~* '^https?://[^/[:space:]?#]+[^[:space:]]*$');
grant select (location_en, location_kn, event_date, start_date, completion_date, budget, source_url) on public.posts to anon;

create function app_private.fill_completion_date() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.completion_date := (coalesce(new.completed_at, now()) at time zone 'Asia/Kolkata')::date;
  return new;
end;
$$;
revoke all on function app_private.fill_completion_date() from public, anon, authenticated, service_role;
create trigger posts_set_completion_date before insert or update on public.posts
  for each row when (new.project_status = 'completed' and new.completion_date is null)
  execute function app_private.fill_completion_date();

alter table public.media
  add column category text check (category in ('development_work','function_inauguration',
    'public_meeting','portrait','document','general')),
  add column approval_status text not null default 'approved'
    check (approval_status in ('pending','approved','rejected')),
  add column sha256 text check (sha256 ~ '^[0-9a-fA-F]{64}$'),
  add column perceptual_hash text check (perceptual_hash ~ '^[0-9a-fA-F]{16}$'),
  add column reviewed_by uuid references public.profiles on delete set null,
  add column reviewed_at timestamptz;
create index media_reviewed_by_idx on public.media (reviewed_by);
create index media_sha256_idx on public.media (sha256);

-- Replace the signature, avoiding ambiguous calls with omitted defaults.
drop function public.save_post(uuid, text, text, text, text, text, text, text, boolean,
  uuid[], uuid, uuid[], text, timestamptz, boolean);
-- Saves a post with its photographs, cover and tags in one transaction, and can complete
-- a project in the same step. Runs as the caller, so Row Level Security still decides.
create function public.save_post(
  p_id uuid, p_category text, p_project_status text,
  p_title_en text, p_title_kn text, p_description_en text, p_description_kn text,
  p_publication_status text, p_is_featured boolean,
  p_media_ids uuid[], p_cover_id uuid, p_tag_ids uuid[],
  p_slug text default null, p_expected_updated_at timestamptz default null,
  p_complete_publish boolean default null,
  p_location_en text default null, p_location_kn text default null,
  p_event_date date default null, p_start_date date default null, p_completion_date date default null,
  p_budget numeric default null, p_source_url text default null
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
      description_kn, publication_status, is_featured, slug,
      location_en, location_kn, event_date, start_date, completion_date, budget, source_url)
    values (p_category, p_project_status, p_title_en, p_title_kn, p_description_en,
      p_description_kn, p_publication_status, p_is_featured,
      coalesce(p_slug, gen_random_uuid()::text),
      p_location_en, p_location_kn, p_event_date, p_start_date, p_completion_date, p_budget, p_source_url)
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
      publication_status = p_publication_status, is_featured = p_is_featured,
      location_en = p_location_en,
      location_kn = p_location_kn,
      event_date = p_event_date,
      start_date = p_start_date,
      completion_date = p_completion_date,
      budget = p_budget,
      source_url = p_source_url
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

revoke all on function public.save_post from public, anon, authenticated, service_role;
grant execute on function public.save_post to authenticated;
