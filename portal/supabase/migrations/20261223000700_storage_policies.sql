-- Policies on storage.objects. Buckets are created separately (npm run setup:storage).
-- Public buckets serve files by URL without a policy, so visitors get no policy at all.
-- There are no UPDATE policies: files are never overwritten by staff, only added or removed.
-- The backend (service_role) bypasses these and handles citizen uploads.

create function app_private.can_access_evidence(p_object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.complaints c
    where c.id::text = split_part(p_object_name, '/', 1)
      and app_private.can_see_assignee(c.assigned_to)
  );
$$;
revoke all on function app_private.can_access_evidence(text) from public, anon, authenticated, service_role;
grant execute on function app_private.can_access_evidence(text) to authenticated;

drop policy if exists rsm_media_select on storage.objects;
drop policy if exists rsm_media_insert on storage.objects;
drop policy if exists rsm_media_delete on storage.objects;
drop policy if exists rsm_publications_select on storage.objects;
drop policy if exists rsm_publications_insert on storage.objects;
drop policy if exists rsm_publications_delete on storage.objects;
drop policy if exists rsm_evidence_select on storage.objects;
drop policy if exists rsm_resolution_insert on storage.objects;

create policy rsm_media_select on storage.objects for select to authenticated using (
  bucket_id in ('public-portfolio', 'profile-images', 'website-assets', 'original-photos')
  and app_private.has_permission('media.manage'));
create policy rsm_media_insert on storage.objects for insert to authenticated with check (
  bucket_id in ('public-portfolio', 'profile-images', 'website-assets', 'original-photos')
  and app_private.has_permission('media.manage'));
create policy rsm_media_delete on storage.objects for delete to authenticated using (
  bucket_id in ('public-portfolio', 'profile-images', 'website-assets', 'original-photos')
  and app_private.has_permission('media.manage')
  and not exists (select 1 from public.media m where m.bucket_name = objects.bucket_id
                  and m.storage_path = objects.name and m.deleted_at is null));

create policy rsm_publications_select on storage.objects for select to authenticated using (
  bucket_id = 'publications' and app_private.has_permission('publications.manage'));
create policy rsm_publications_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'publications' and app_private.has_permission('publications.manage'));
create policy rsm_publications_delete on storage.objects for delete to authenticated using (
  bucket_id = 'publications' and app_private.has_permission('publications.manage')
  and not exists (select 1 from public.media m where m.bucket_name = objects.bucket_id
                  and m.storage_path = objects.name and m.deleted_at is null)
  and not exists (select 1 from public.publications p where p.pdf_storage_path = objects.name));

-- Evidence paths start with the complaint id: <complaint_id>/<file>.
create policy rsm_evidence_select on storage.objects for select to authenticated using (
  bucket_id in ('complaint-evidence', 'resolution-evidence')
  and app_private.can_access_evidence(name));
create policy rsm_resolution_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'resolution-evidence' and app_private.can_access_evidence(name));
