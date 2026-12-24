-- Row Level Security and least-privilege grants. Nothing is reachable unless granted here.
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles','roles','permissions','role_permissions','user_roles','audit_logs','media','posts',
    'post_media','tags','post_tags','departments','complaint_categories','complaints',
    'complaint_history','complaint_assignments','complaint_media','complaint_notes',
    'complaint_feedback','complaint_publications','site_settings','hero_sections',
    'about_sections','publications','notifications']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end;
$$;
alter table app_private.complaint_counters enable row level security;

-- History and audit records are append-only, even for the backend.
revoke update, delete on public.audit_logs, public.complaint_history,
  public.complaint_assignments from service_role;
revoke delete on public.complaints from service_role;

-- Functions: remove default execute rights, then grant one by one.
revoke all on all functions in schema app_private from public, anon, authenticated, service_role;
revoke all on function
  public.complete_project(uuid, boolean),
  public.update_complaint_status(uuid, text, text),
  public.assign_complaint(uuid, uuid, uuid),
  public.create_public_story(uuid, text, text, text, text),
  public.approve_public_story(uuid),
  public.close_complaint(uuid, text, text, text),
  public.get_unassigned_complaint_queue(),
  public.get_complaint_for_citizen(text, text),
  public.reopen_complaint_for_citizen(text, text, text)
from public, anon, authenticated, service_role;

grant usage on schema app_private to authenticated;
grant execute on function
  app_private.has_permission(text), app_private.has_role(text), app_private.is_staff(),
  app_private.can_see_assignee(uuid), app_private.can_access_complaint(uuid)
to authenticated;
grant execute on function
  public.complete_project(uuid, boolean),
  public.update_complaint_status(uuid, text, text),
  public.assign_complaint(uuid, uuid, uuid),
  public.create_public_story(uuid, text, text, text, text),
  public.approve_public_story(uuid),
  public.close_complaint(uuid, text, text, text),
  public.get_unassigned_complaint_queue()
to authenticated;
grant execute on function
  public.get_complaint_for_citizen(text, text),
  public.reopen_complaint_for_citizen(text, text, text)
to service_role;

grant usage on schema public to anon, authenticated, service_role;

-- ---------- Public website (anon): published or active rows, public columns only ----------
grant select (id, category, title_en, title_kn, description_en, description_kn, slug,
  publication_status, project_status, cover_image_id, is_featured, created_at, updated_at,
  published_at, completed_at, deleted_at) on public.posts to anon;
grant select on public.post_media, public.post_tags, public.tags, public.site_settings,
  public.hero_sections, public.about_sections, public.publications to anon;
grant select (id, bucket_name, storage_path, mime_type, width, height, alt_text_en, alt_text_kn,
  deleted_at) on public.media to anon;
grant select (id, name_en, name_kn, slug, is_active) on public.complaint_categories to anon;

create policy posts_public_read on public.posts for select to anon
  using (publication_status = 'published' and deleted_at is null);
create policy post_media_public_read on public.post_media for select to anon
  using (exists (select 1 from public.posts p where p.id = post_id
    and p.publication_status = 'published' and p.deleted_at is null));
create policy post_tags_public_read on public.post_tags for select to anon
  using (exists (select 1 from public.posts p where p.id = post_id
    and p.publication_status = 'published' and p.deleted_at is null));
create policy tags_public_read on public.tags for select to anon using (true);
create policy site_settings_public_read on public.site_settings for select to anon using (true);
create policy hero_sections_public_read on public.hero_sections for select to anon using (is_active);
create policy about_sections_public_read on public.about_sections for select to anon using (is_active);
create policy publications_public_read on public.publications for select to anon
  using (publication_status = 'published');
create policy complaint_categories_public_read on public.complaint_categories
  for select to anon using (is_active);
-- An image is public only while something visible uses it. The subqueries are themselves under RLS.
create policy media_public_read on public.media for select to anon using (
  deleted_at is null and bucket_name <> 'original-photos' and (
    exists (select 1 from public.post_media x where x.media_id = media.id)
    or exists (select 1 from public.hero_sections x where x.media_id = media.id)
    or exists (select 1 from public.about_sections x where media.id in (x.personal_media_id, x.son_media_id))
    or exists (select 1 from public.publications x where x.cover_media_id = media.id)
    or exists (select 1 from public.site_settings x where media.id in (x.logo_media_id, x.footer_logo_media_id))
  ));

-- ---------- CMS staff ----------
grant select, insert, update, delete on public.posts, public.post_media, public.post_tags,
  public.tags, public.media, public.hero_sections, public.about_sections, public.publications
  to authenticated;
grant select, insert, update on public.site_settings to authenticated;

create policy posts_staff on public.posts for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy post_media_staff on public.post_media for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy post_tags_staff on public.post_tags for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy tags_staff on public.tags for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy hero_sections_staff on public.hero_sections for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy about_sections_staff on public.about_sections for all to authenticated
  using (app_private.has_permission('content.manage'))
  with check (app_private.has_permission('content.manage'));
create policy media_staff on public.media for all to authenticated
  using (app_private.has_permission('media.manage'))
  with check (app_private.has_permission('media.manage'));
create policy publications_staff on public.publications for all to authenticated
  using (app_private.has_permission('publications.manage'))
  with check (app_private.has_permission('publications.manage'));
create policy site_settings_staff on public.site_settings for all to authenticated
  using (app_private.has_role('super_admin'))
  with check (app_private.has_role('super_admin'));
create policy site_settings_staff_read on public.site_settings for select to authenticated
  using (app_private.is_staff());

-- ---------- Staff accounts ----------
grant select, insert, update, delete on public.profiles, public.user_roles,
  public.role_permissions to authenticated;
grant select on public.roles, public.permissions, public.audit_logs to authenticated;

create policy profiles_self_read on public.profiles for select to authenticated
  using (id = auth.uid() or app_private.has_permission('staff.manage'));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin on public.profiles for all to authenticated
  using (app_private.has_permission('staff.manage'))
  with check (app_private.has_permission('staff.manage'));
create policy roles_read on public.roles for select to authenticated using (app_private.is_staff());
create policy permissions_read on public.permissions for select to authenticated
  using (app_private.is_staff());
create policy role_permissions_read on public.role_permissions for select to authenticated
  using (app_private.is_staff());
create policy role_permissions_admin on public.role_permissions for all to authenticated
  using (app_private.has_permission('staff.manage'))
  with check (app_private.has_permission('staff.manage'));
create policy user_roles_read on public.user_roles for select to authenticated
  using (user_id = auth.uid() or app_private.has_permission('staff.manage'));
create policy user_roles_admin on public.user_roles for all to authenticated
  using (app_private.has_permission('staff.manage'))
  with check (app_private.has_permission('staff.manage'));
create policy audit_logs_read on public.audit_logs for select to authenticated
  using (app_private.has_permission('audit.read'));

-- ---------- Complaints ----------
grant select, insert, update on public.departments, public.complaint_categories to authenticated;
grant select on public.complaints, public.complaint_history, public.complaint_assignments,
  public.complaint_feedback, public.complaint_publications, public.notifications to authenticated;
-- status and assigned_to change only through the functions above.
grant update (category_id, priority, external_reference, resolution_notes, landmark, address)
  on public.complaints to authenticated;
grant select, insert on public.complaint_media, public.complaint_notes to authenticated;

create policy departments_read on public.departments for select to authenticated
  using (app_private.has_permission('complaints.manage')
      or app_private.has_permission('departments.manage'));
create policy departments_admin on public.departments for all to authenticated
  using (app_private.has_permission('departments.manage'))
  with check (app_private.has_permission('departments.manage'));
create policy complaint_categories_read on public.complaint_categories for select to authenticated
  using (is_active or app_private.is_staff());
create policy complaint_categories_admin on public.complaint_categories for all to authenticated
  using (app_private.has_permission('departments.manage'))
  with check (app_private.has_permission('departments.manage'));
create policy complaints_read on public.complaints for select to authenticated
  using (app_private.can_see_assignee(assigned_to));
create policy complaints_update on public.complaints for update to authenticated
  using (app_private.can_see_assignee(assigned_to))
  with check (app_private.can_see_assignee(assigned_to));
create policy complaint_history_read on public.complaint_history for select to authenticated
  using (app_private.can_access_complaint(complaint_id));
create policy complaint_assignments_read on public.complaint_assignments for select to authenticated
  using (app_private.can_access_complaint(complaint_id));
create policy complaint_feedback_read on public.complaint_feedback for select to authenticated
  using (app_private.can_access_complaint(complaint_id));
create policy complaint_publications_read on public.complaint_publications for select to authenticated
  using (app_private.can_access_complaint(complaint_id)
      or app_private.has_permission('stories.approve'));
create policy complaint_media_read on public.complaint_media for select to authenticated
  using (app_private.can_access_complaint(complaint_id));
create policy complaint_media_resolution_insert on public.complaint_media for insert to authenticated
  with check (media_type = 'resolution_evidence' and uploaded_by = auth.uid()
    and app_private.can_access_complaint(complaint_id));
create policy complaint_notes_read on public.complaint_notes for select to authenticated
  using (app_private.can_access_complaint(complaint_id));
create policy complaint_notes_insert on public.complaint_notes for insert to authenticated
  with check (created_by = auth.uid() and app_private.can_access_complaint(complaint_id));
create policy notifications_own_read on public.notifications for select to authenticated
  using (recipient_id = auth.uid() and app_private.is_staff());
