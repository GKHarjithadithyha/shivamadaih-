# Database and Supabase

## Existing hosted project

The owner applied SQL through SQL Editor on `tohzrgilkuztwgdrplvk`, most recently [phase13b_live.sql](../../supabase/apply/phase13b_live.sql). REST comparison found no missing table, column or function. That comparison does not cover definitions, indexes, triggers, policies or migration history. The history table may be incomplete or absent.

**Block `supabase db push` until all three checks below are complete.** For this reason `db.migrations.enabled` is `false` in [config.jsonc](../../supabase/config.jsonc). While it is off, `supabase db push`, `supabase db reset` and a [Supabase GitHub connection](https://supabase.com/docs/guides/deployment/branching/github-integration) skip the migration files. With it on, a connected repository can run them on the hosted project at every push to `main`. Switch it on only after the checks, or in your own copy for a new empty project.

1. Confirm the linked project reference. Run [inspect_live.sql](../../supabase/inspect_live.sql) in SQL Editor. Compare object names and counts with the migrations. Check RLS, policies, indexes and triggers with [verification.sql](../../supabase/verification.sql) and the database catalog.
2. From `portal/` run `npx supabase migration list` against that same project. Compare each version with the actual objects. An empty history does not mean an empty database.
3. If needed, agree the reconciliation with the owner. Use `npx supabase migration repair <version> --status applied` only for versions proved present. Repair changes history. It cannot supply missing SQL. Resolve partial versions separately. List again and stop on any unexplained difference.

## Tables

Names are in `public` unless qualified. Supabase Auth owns identities. Storage owns objects.

| Table                           | Purpose                                            |
| ------------------------------- | -------------------------------------------------- |
| profiles                        | Staff identity and activation state                |
| roles                           | Staff role definitions                             |
| permissions                     | Database capabilities                              |
| role_permissions                | Capabilities granted per role                      |
| user_roles                      | Profile membership in roles                        |
| audit_logs                      | Recorded operations and entity references          |
| media                           | Object metadata, approval, hashes and translations |
| posts                           | Portfolio entries, projects and public stories     |
| post_media                      | Ordered post photographs                           |
| tags                            | Bilingual labels                                   |
| post_tags                       | Post label membership                              |
| departments                     | Routing directory                                  |
| complaint_categories            | Selectable issue types                             |
| complaints                      | Private submission, assignment and current state   |
| complaint_history               | Status timeline and remarks                        |
| complaint_assignments           | Routing history                                    |
| complaint_media                 | Private evidence references                        |
| complaint_notes                 | Internal case notes                                |
| complaint_feedback              | Citizen ratings and comments                       |
| complaint_publications          | Case to public story link and approval             |
| site_settings                   | Site identity and office details                   |
| hero_sections                   | Homepage introduction and calls to action          |
| about_sections                  | Biography, journey and vision                      |
| publications                    | Book metadata, PDF and download count              |
| notifications                   | Delivery records and duplicate suppression         |
| news                            | Dated media items and sources                      |
| albums                          | Gallery collections and covers                     |
| album_media                     | Ordered album membership                           |
| constituency_profile            | Area description and visibility                    |
| constituency_stats              | Individual constituency figures                    |
| app_private.complaint_counters  | Complaint numbering                                |
| app_private.rate_limits         | Hashed counters and window expiry                  |
| app_private.tracking_challenges | Code attempts and tracking session hashes          |

## Access and functions

Grants limit operations and columns. RLS filters rows. Anonymous readers see eligible published records, approved linked media and permitted directory data. They cannot query cases directly. Active staff combine roles. Content editors manage content. Complaint officers see assigned cases. Super Admin can see all cases. A limited queue function handles unassigned work. Storage policies protect private objects. A public object URL can bypass CMS visibility. See [client boundaries](04-ARCHITECTURE.md).

| Public schema functions                                    | Purpose                                            |
| ---------------------------------------------------------- | -------------------------------------------------- |
| save_post, complete_project, save_album                    | Save content and attachments or complete a project |
| media_usage, record_publication_download                   | Find media references and count downloads          |
| get_public_departments, get_public_story_ids               | Expose limited public directory and story data     |
| update_complaint_status, assign_complaint, close_complaint | Staff case changes                                 |
| get_unassigned_complaint_queue, complaint_report           | Queue and date-range export                        |
| create_public_story, approve_public_story                  | Prepare and approve case stories                   |
| get_complaint_for_citizen, reopen_complaint_for_citizen    | Restricted timeline and reopening                  |
| consume_rate_limit                                         | Count requests atomically                          |
| create_tracking_challenge, get_tracking_challenge_phone    | Start verification and retrieve the bound number   |
| verify_tracking_challenge, get_tracking_session            | Check attempts and retrieve an active session      |

`public` is a schema name. Execution grants still apply. Private helpers `has_permission`, `has_role` and `is_staff` check staff rights. `can_see_assignee`, `can_access_complaint` and `can_access_evidence` restrict cases and files. `approved_photo` checks media without circular policies. `write_audit` records changes.

## Trigger map

| app_private function     | Effect                               | Triggers                                                                                                                                                                                                                                                                                                                                         |
| ------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| guard_profile            | Protect profile fields               | profiles_guard                                                                                                                                                                                                                                                                                                                                   |
| set_updated_at           | Stamp edits                          | profiles_set_updated_at, posts_set_updated_at, departments_set_updated_at, complaints_set_updated_at, site_settings_set_updated_at, hero_sections_set_updated_at, about_sections_set_updated_at, publications_set_updated_at, news_set_updated_at, albums_set_updated_at, constituency_profile_set_updated_at, constituency_stats_set_updated_at |
| audit_role_change        | Log membership changes               | user_roles_audit                                                                                                                                                                                                                                                                                                                                 |
| prepare_post             | Validate post state                  | posts_prepare                                                                                                                                                                                                                                                                                                                                    |
| audit_content            | Log content changes                  | posts_audit, post_media_audit, site_settings_audit, hero_sections_audit, about_sections_audit, publications_audit, news_audit, albums_audit, album_media_audit, constituency_profile_audit, constituency_stats_audit                                                                                                                             |
| prepare_complaint        | Number cases and enforce transitions | complaints_prepare                                                                                                                                                                                                                                                                                                                               |
| record_complaint_changes | Record history and assignments       | complaints_record                                                                                                                                                                                                                                                                                                                                |
| guard_feedback           | Require finished case                | complaint_feedback_guard                                                                                                                                                                                                                                                                                                                         |
| guard_story_publish      | Require story approval               | posts_guard_story                                                                                                                                                                                                                                                                                                                                |
| revoke_story_approval    | Reset approval after photo edits     | post_media_revoke_story_approval                                                                                                                                                                                                                                                                                                                 |
| guard_media_removal      | Protect referenced files             | media_guard_removal                                                                                                                                                                                                                                                                                                                              |
| prepare_publication      | Prepare publication state            | publications_prepare, news_prepare, albums_prepare                                                                                                                                                                                                                                                                                               |
| fill_completion_date     | Supply completion date               | posts_set_completion_date                                                                                                                                                                                                                                                                                                                        |
| content_author           | Record authorship                    | news_author, albums_author, publications_author, constituency_profile_author                                                                                                                                                                                                                                                                     |
| guard_last_admin         | Protect final active administrator   | profiles_last_admin, user_roles_last_admin                                                                                                                                                                                                                                                                                                       |

## Storage

These are creation settings in `portal-setup.cjs`. Hosted limits are **Not verified**. All accept JPEG, PNG and WebP. Publications also accepts PDF.

| Bucket              | Access  | MiB per object |
| ------------------- | ------- | -------------- |
| public-portfolio    | Public  | 5              |
| profile-images      | Public  | 5              |
| website-assets      | Public  | 5              |
| publications        | Public  | 25             |
| original-photos     | Private | 15             |
| complaint-evidence  | Private | 10             |
| resolution-evidence | Private | 10             |

`npm run setup:storage` checks the hosted target. Adding `-- --apply` creates missing buckets only. It skips existing settings. Compare visibility, MIME rules and limits separately. See [upload limits](11-KNOWN-ISSUES.md).

## Migration order

- [20261223000100_staff_and_audit.sql](../../supabase/migrations/20261223000100_staff_and_audit.sql) — Staff identities, permissions and audit helpers.
- [20261223000200_cms_and_media.sql](../../supabase/migrations/20261223000200_cms_and_media.sql) — Portfolio, media, tags and completion.
- [20261223000300_complaints.sql](../../supabase/migrations/20261223000300_complaints.sql) — Cases, history, assignments and story controls.
- [20261223000400_site_content_and_notifications.sql](../../supabase/migrations/20261223000400_site_content_and_notifications.sql) — Site copy, books and notifications.
- [20261223000500_grants_and_rls.sql](../../supabase/migrations/20261223000500_grants_and_rls.sql) — Table grants and row policies.
- [20261223000600_baseline_data.sql](../../supabase/migrations/20261223000600_baseline_data.sql) — Seed roles and reference data.
- [20261223000700_storage_policies.sql](../../supabase/migrations/20261223000700_storage_policies.sql) — Storage object policies.
- [20261223000800_save_post.sql](../../supabase/migrations/20261223000800_save_post.sql) — Transactional post save.
- [20261224000100_public_complaints.sql](../../supabase/migrations/20261224000100_public_complaints.sql) — Rate counters and tracking sessions.
- [20261225000100_posts_and_media.sql](../../supabase/migrations/20261225000100_posts_and_media.sql) — Project details, completion dates and media changes.
- [20261225000200_site_content.sql](../../supabase/migrations/20261225000200_site_content.sql) — News, albums, constituency and book downloads.
- [20261225000300_media_visibility.sql](../../supabase/migrations/20261225000300_media_visibility.sql) — Remove circular media policies.
- [20261225000400_staff_and_reports.sql](../../supabase/migrations/20261225000400_staff_and_reports.sql) — Staff deactivation, last admin protection and export.
- [20261225000500_kannada_remarks.sql](../../supabase/migrations/20261225000500_kannada_remarks.sql) — Write Kannada status remarks.
- [20261225000600_citizen_remarks_kn.sql](../../supabase/migrations/20261225000600_citizen_remarks_kn.sql) — Return Kannada remarks to citizens.
- [20261226000100_tracking_challenge_phone.sql](../../supabase/migrations/20261226000100_tracking_challenge_phone.sql) — Read phone for an open challenge.
- [20261226000200_complaint_numbers_media.sql](../../supabase/migrations/20261226000200_complaint_numbers_media.sql) — Preserve long numbers and enforce active media uniqueness.
- [20261226000300_album_category_photo_location.sql](../../supabase/migrations/20261226000300_album_category_photo_location.sql) — Album category and bilingual photo locations.
- [20261227000100_action_taken_status.sql](../../supabase/migrations/20261227000100_action_taken_status.sql) — Action Taken complaint status. Apply it before the app version that uses it.

## Add a migration

Create a new timestamped SQL file sorting after the last version. Include grants, RLS, tests and a recovery plan. Keep previously applied files intact. From `portal/` regenerate the fresh-database bundle with `node scripts/build-schema.mjs`, types with `npx tsx scripts/generate-db-types.ts` and inspection with `npm run verify:migrations -- --write-inspection`. Review generated differences and run `npm test`. Test the upgrade and rollback on a disposable copy. After reconciliation and backup, have the owner approve only the pending delta. Record its version and recheck objects and access. See [recovery](15-ROLLBACK-AND-RECOVERY.md).
