-- Read-only checks to run after applying the schema (SQL Editor).

-- 1. Application tables and RLS. Expect 30 rows, all rls_enabled = true.
select c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by 1;

-- 2. Seed counts. Expect 3 roles, 9 permissions, 13 categories, 1 settings row.
select (select count(*) from public.roles) as roles,
       (select count(*) from public.permissions) as permissions,
       (select count(*) from public.complaint_categories) as categories,
       (select count(*) from public.site_settings) as settings_rows;

-- 3. Anonymous access to private tables. Expect zero rows.
select t as exposed_to_anon from unnest(array[
  'profiles','user_roles','audit_logs','departments','complaints','complaint_history',
  'complaint_assignments','complaint_media','complaint_notes','complaint_feedback',
  'complaint_publications','notifications']) t
where has_table_privilege('anon', 'public.' || t, 'select,insert,update,delete')
   or has_any_column_privilege('anon', 'public.' || t, 'select,insert,update');

-- 4. Expect get_public_departments, get_public_story_ids, record_publication_download
-- and approved_photo (policy helper in the private schema).
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'app_private') and p.proname <> 'rls_auto_enable'
  and has_function_privilege('anon', p.oid, 'execute');

-- 5. SECURITY DEFINER functions without a fixed search_path. Expect zero rows.
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'app_private') and p.prosecdef and p.proname <> 'rls_auto_enable'
  and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%');

-- 6. Storage buckets (run `npm run setup:storage -- --apply` first).
-- Expect seven rows with status = 'ok'.
select e.name,
  case when b.id is null then 'MISSING'
       when b.public <> e.public then 'WRONG VISIBILITY'
       when b.file_size_limit is null or b.allowed_mime_types is null then 'NO LIMITS'
       else 'ok' end as status
from (values ('public-portfolio', true), ('profile-images', true), ('website-assets', true),
  ('publications', true), ('original-photos', false), ('complaint-evidence', false),
  ('resolution-evidence', false)) e(name, public)
left join storage.buckets b on b.id = e.name order by 1;

-- 7. Storage policies. Expect the eight rsm_ policies and nothing for anon, public or UPDATE.
select policyname, cmd, roles from pg_policies
where schemaname = 'storage' and tablename = 'objects' order by 1;

-- 8. Triggers on application tables.
select c.relname as table_name, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid
where not t.tgisinternal and c.relnamespace = 'public'::regnamespace order by 1, 2;

-- 9. Foreign keys without a supporting index. Expect zero rows.
select c.conrelid::regclass as table_name, c.conname from pg_constraint c
join pg_class t on t.oid = c.conrelid
where c.contype = 'f' and t.relnamespace = 'public'::regnamespace
  and not exists (select 1 from pg_index i where i.indrelid = c.conrelid
    and (i.indkey::int2[])[0] = c.conkey[1]);

-- 10. Policies per table.
select tablename, count(*) as policies from pg_policies
where schemaname = 'public' group by 1 order by 1;

-- 11. Phase 06 tables with unexpected anonymous writes. Expect zero rows.
select t from unnest(array['news','albums','album_media','constituency_profile','constituency_stats']) t
where has_table_privilege('anon','public.' || t,'insert,update,delete');

-- 12. Expect five rows, each with authenticated execution and only downloads open to anon.
select proname, has_function_privilege('anon',oid,'execute') as anonymous,
  has_function_privilege('authenticated',oid,'execute') as signed_in
from pg_proc where pronamespace = 'public'::regnamespace
  and proname in ('save_album','save_post','media_usage','complaint_report','record_publication_download');

-- 13. Expect one four-argument function, two defaults, authenticated only.
select oid::regprocedure, pronargdefaults,
  has_function_privilege('authenticated',oid,'execute') as staff,
  has_function_privilege('anon',oid,'execute') as anonymous,
  has_function_privilege('service_role',oid,'execute') as service
from pg_proc where pronamespace = 'public'::regnamespace and proname = 'update_complaint_status';

-- 14. Expect Kannada public remarks and service-only execution.
select oid::regprocedure,
  strpos(prosrc, '''remarks_kn'', h.public_remarks_kn') > 0 as kannada_remarks,
  has_function_privilege('anon',oid,'execute') as anonymous,
  has_function_privilege('authenticated',oid,'execute') as staff,
  has_function_privilege('service_role',oid,'execute') as service
from pg_proc where oid = 'public.get_complaint_for_citizen(text,text)'::regprocedure;

-- 15. Expect one row: security definer with a fixed search_path, service-only execution.
select oid::regprocedure, prosecdef as security_definer, proconfig is not null as fixed_search_path,
  has_function_privilege('anon',oid,'execute') as anonymous,
  has_function_privilege('authenticated',oid,'execute') as staff,
  has_function_privilege('service_role',oid,'execute') as service
from pg_proc where oid = 'public.get_tracking_challenge_phone(uuid)'::regprocedure;

-- 16. Expect one row: a unique active-media index and variable-width complaint numbering.
select (select indexdef from pg_indexes
        where schemaname='public' and indexname='media_active_bucket_sha256_uidx') as sha256_index,
  strpos(prosrc, 'greatest(6, length(v_next::text))') > 0 as full_counter
from pg_proc where oid='app_private.prepare_complaint()'::regprocedure;

-- 17. Expect one row: one save_album with three defaults, staff-only, and anon can read the new columns.
select oid::regprocedure, pronargdefaults,
  has_function_privilege('authenticated',oid,'execute') as staff,
  has_function_privilege('anon',oid,'execute') as anonymous,
  has_column_privilege('anon','public.albums','category','select') as album_category,
  has_column_privilege('anon','public.media','location_en','select') as location_en,
  has_column_privilege('anon','public.media','location_kn','select') as location_kn
from pg_proc where pronamespace = 'public'::regnamespace and proname = 'save_album';

-- 18. Expect one row: the action_taken status is allowed, with its transitions.
select pg_get_constraintdef(c.oid) like '%action_taken%' as status_allowed,
  strpos(p.prosrc, 'when ''action_taken'' then') > 0 as transitions
from pg_constraint c, pg_proc p
where c.conname = 'complaints_status_check' and c.conrelid = 'public.complaints'::regclass
  and p.oid = 'app_private.prepare_complaint()'::regprocedure;
