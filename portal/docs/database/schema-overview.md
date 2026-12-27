# Database schema overview

30 application tables in `public`, plus `complaint_counters`, `rate_limits` and `tracking_challenges` in `app_private`. Source of truth: `supabase/migrations/`. `supabase/complete_schema.sql` is generated from them (`node scripts/build-schema.mjs`).

| Area       | Tables                                                                                                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Staff      | `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`                                                                                                                    |
| CMS        | `posts`, `tags`, `post_tags`, `media`, `post_media`                                                                                                                                     |
| Complaints | `departments`, `complaint_categories`, `complaints`, `complaint_history`, `complaint_assignments`, `complaint_media`, `complaint_notes`, `complaint_feedback`, `complaint_publications` |
| Website    | `site_settings` (single row), `hero_sections`, `about_sections`, `publications`                                                                                                         |
| System     | `notifications`, `audit_logs`                                                                                                                                                           |

Phase 06 adds `news`, `albums`, `album_media`, `constituency_profile` and `constituency_stats`. Public photos require approval. The new post location, dates, budget and source URL are also public on published rows.

- `save_album` checks the previous update timestamp like `save_post`.
- `media_usage()` counts all occupied slots, including retained references.
- `record_publication_download(id)` counts eligible anonymous downloads.
- `complaint_report(from, to)` uses inclusive Indian calendar dates and requires an active super admin.

## Website collections

| Section                     | Filter (published, not deleted)                                                    |
| --------------------------- | ---------------------------------------------------------------------------------- |
| Completed Works             | `category = 'development_work'` and `project_status = 'completed'`                 |
| Upcoming Projects           | `category = 'development_work'` and `project_status in ('upcoming','in_progress')` |
| Functions and Inaugurations | `category = 'function_inauguration'`                                               |
| Public Meetings             | `category = 'public_meeting'`                                                      |

A project stays one row for its whole life.

## Rules enforced by the database

- A post needs a title in at least one language. `project_status` is set for development work only.
- The cover image must be one of the post's photographs. Removing that photograph clears the cover.
- An image in use cannot be deleted or soft-deleted. Complaint evidence buckets cannot be registered in `media`.
- Complaint numbers (`RSM-YYYY-000001`, Indian time) are assigned by the database and cannot change.
- New complaints start as `received`. History and assignment rows are written automatically.
- A story made from a complaint cannot be published until approved.

## Allowed status changes

| From         | To                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------- |
| received     | under_review                                                                              |
| under_review | forwarded, assigned, in_progress, action_taken, resolved, closed (spam or duplicate only) |
| forwarded    | acknowledged, assigned, in_progress, action_taken, resolved, under_review                 |
| acknowledged | assigned, in_progress, action_taken, resolved                                             |
| assigned     | in_progress, action_taken, forwarded, resolved                                            |
| in_progress  | assigned, forwarded, action_taken, resolved                                               |
| action_taken | resolved                                                                                  |
| resolved     | closed, reopened                                                                          |
| closed       | reopened                                                                                  |
| reopened     | under_review, forwarded, assigned, in_progress, action_taken, resolved                    |

The app offers one path: received, under_review, in_progress (shown as Action Initiated), action_taken, resolved. No department or officer is needed. `forwarded`, `acknowledged` and `assigned` stay valid for older complaints, but the app never offers them.

## Functions callable through the API

| Function                                                                        | Caller                                             |
| ------------------------------------------------------------------------------- | -------------------------------------------------- |
| `complete_project(project_id, publish_now)`                                     | Content manager                                    |
| `update_complaint_status(p_complaint_id, p_status, p_public_remarks)`           | Complaint staff with access to the case            |
| `assign_complaint(p_complaint_id, p_department_id, p_assignee)`                 | Same                                               |
| `close_complaint(p_complaint_id, p_closure_type, p_reason, p_duplicate_number)` | Same                                               |
| `get_unassigned_complaint_queue()`                                              | Complaint officers and super admin                 |
| `create_public_story(...)`                                                      | Same; complaint must be resolved or closed         |
| `approve_public_story(p_post_id)`                                               | Super admin                                        |
| `get_complaint_for_citizen(number, phone)`                                      | Backend (`service_role`) only                      |
| `reopen_complaint_for_citizen(number, phone, reason)`                           | Backend only                                       |
| `get_tracking_challenge_phone(p_id)`                                            | Backend only; open challenges only (Twilio Verify) |

**The two citizen functions do not verify the phone number.** The backend must complete mobile (OTP) verification before calling them.

## Notes for API developers

- `posts` and `post_media` are linked twice, so embedded selects must name the key: `post_media!post_media_post_id_fkey(*)`.
- Upload resolution and complaint evidence to `<complaint_id>/<file>`.

- Anonymous queries on `posts`, `media` and `complaint_categories` must name their columns; `select *` is refused because staff columns are not granted. Public `posts` columns: `id, category, title_en, title_kn, description_en, description_kn, slug, publication_status, project_status, cover_image_id, is_featured, created_at, updated_at, published_at, completed_at`.
- Citizens submit complaints through the backend; there is no anonymous insert.
- `posts.slug` defaults to a random UUID; set a readable slug when you have one.
