# Full functional QA audit (Phase 09)

Date: 24 December 2026
Scope: the `portal` application (public bilingual website, staff admin panel, complaint system).
Type: diagnostic only. No application code, database, Supabase setting or migration was changed in this phase.

## 1. How the tests were run

Two environments were used. Every result below is labelled **LIVE** or **LOCAL**.

| Label | What ran | Database | Purpose |
|---|---|---|---|
| **LIVE** | Working tree of `integration/merge-main` (staged merge of `origin/main` 45dcc55 plus the unstaged admin sign-in fixes), `next dev --webpack` at `http://localhost:3000` | The live Supabase project | Find what is broken for the owner today |
| **LOCAL** (simulated) | Production build in `portal/.next` (built before the merge, Phase 08 code), `next start` at `127.0.0.1:3112` | Local embedded PostgreSQL with all 16 migrations, local PostgREST, and a fake Supabase gateway for Auth, Storage and SMS capture | Prove whether each workflow works once the database is up to date, including destructive, publishing and notification steps |

Limits of this setup:

- The LOCAL build is the pre-merge code. Workflows added or changed by the merge are only covered by the LIVE run.
- The merge also adds a separate `admin/` application. It was not tested in this phase.
- LOCAL users are synthetic (`admin`, `editor`, `officer` at `test.local`). LOCAL SMS messages are captured by the fake gateway; nothing was sent to a phone.

Safety rules followed on LIVE:

- The owner's session was reused and never signed out. No password, account or permission was changed.
- Write tests used `QA_TEST_` drafts only. Each one failed before anything was stored (see QA-01).
- No complaint status was changed on LIVE, because only real complaints exist there.
- Complaint and staff pages were not screenshotted on LIVE, so no citizen data appears in the evidence.
- A read-only count after testing found 0 `QA_TEST_` rows in posts, publications, media, complaints and departments, and no new files in the `public-portfolio` bucket.

Evidence: 60 screenshots in [qa-evidence/](qa-evidence/). Files starting with `local-` come from the LOCAL run and show synthetic data only.

## 2. Final summary

1. **Pages discovered:** 65 page URLs. Public: 14 pages in English and 14 in Kannada. Admin: 37 (16 sections, 7 "new" forms, 9 edit pages, `/admin`, and 5 sign-in pages). Edit pages are counted once per type.
2. **Pages tested:** 63 of 65. The edit pages for events and public meetings were not opened; they use the same editor as completed works, which was tested.
3. **Interactive controls discovered:** 400 buttons, inputs and selects counted on LIVE pages (counted per page, not de-duplicated), plus 29 unique internal links (0 broken).
4. **Test cases executed:** 293 (158 LIVE, 135 LOCAL). Runs that failed because of mistakes in the test scripts were rerun and are counted once.
5. **Passed:** 232 (97 LIVE, 135 LOCAL).
6. **Failed:** 49, all LIVE. Most share one cause (QA-01). The responsive suite alone repeats the gallery and publication failures at 7 widths each.
7. **Partially working:** 12 LIVE pages. Works, inaugurations, meetings, upcoming, services and contact (English and Kannada) load, but complaint stories and the department list are missing (QA-13).
8. **Blocked or untested:** see section 6.
9. **Critical defects (P0):** 1. QA-01: the live database is 9 migrations behind the code.
10. **High-priority defects (P1):** 11 (QA-02 to QA-12).
11. **Image upload root cause:** the duplicate-photo check reads `media.sha256`, which does not exist on LIVE (`42703`). Migration `20261225000100_posts_and_media.sql` adds it and has not been applied. The upload fails after sign-in, validation and WebP conversion, but before Storage, so nothing is saved. LOCAL, with the column present, every upload case passes. Details: QA-02.
12. **Missing database dependencies:** 5 tables, 33 columns and 12 functions. See section 4.
13. **Required environment configuration:** see section 5.
14. **Recommended repair sequence:** see section 7.
15. **Ready for client use: No.** On LIVE, the admin dashboard, all uploads, all content saves, complaint submission, complaint tracking and five public pages fail. LOCAL shows that the code works once the database is updated: 135 of 135 LOCAL tests passed. The main blocker is the database, then SMS configuration, then the soft-404 issue from the merge.

## 3. Defects

### Overview

| ID | Sev | Area | Title | Env |
|---|---|---|---|---|
| QA-01 | P0 | Database | Live database is 9 migrations behind the code | LIVE |
| QA-02 | P1 | Storage / API | Photo uploads fail everywhere | LIVE |
| QA-03 | P1 | Database / Frontend | Admin dashboard and media library do not load | LIVE |
| QA-04 | P1 | Database / Backend | Completed works, events, meetings and upcoming projects cannot be saved | LIVE |
| QA-05 | P1 | Database | News module fails (admin and public) | LIVE |
| QA-06 | P1 | Database | Photo albums and gallery fail (admin and public) | LIVE |
| QA-07 | P1 | Database | Publications fail (admin and public) | LIVE |
| QA-08 | P1 | Database | Constituency fails (admin and public) | LIVE |
| QA-09 | P1 | Frontend / Database | Public home page fails in English and Kannada | LIVE |
| QA-10 | P1 | API / Database | Citizens cannot submit complaints | LIVE |
| QA-11 | P1 | External service / Database | Complaint tracking (SMS code) unavailable | LIVE |
| QA-12 | P1 | API / Database | Complaint CSV export fails | LIVE |
| QA-13 | P2 | Database / API | Complaint stories and public department list missing | LIVE |
| QA-14 | P2 | Frontend | Unknown addresses return HTTP 200 instead of 404 | LIVE |
| QA-15 | P2 | Tooling | `next dev` fails with the default bundler | LIVE |
| QA-16 | P2 | Authentication | Supabase Auth URLs do not match the app address | LIVE |
| QA-17 | P2 | Missing functionality | Citizens get no message when their complaint status changes | LOCAL |
| QA-18 | P3 | UI/UX / Backend | Database update errors show misleading messages | LIVE |
| QA-19 | P3 | UI/UX | A publication can be published without its PDF | LOCAL |
| QA-20 | P3 | Storage | Public bucket size limit is below the app's upload limit | LIVE (config) |

### QA-01: Live database is 9 migrations behind the code (P0)

- **Module:** Database (affects every module).
- **Page URL:** all.
- **Action:** read-only comparison of the live schema (PostgREST OpenAPI and Storage bucket list) with `types/database.ts`.
- **Expected:** the live schema matches all 16 files in `supabase/migrations/`.
- **Actual:** only the first 7 migrations (`20261223000100` to `20261223000700`) are present. Live has 25 of 30 expected tables.
- **Reproduction:** run the read-only metadata check, or open any page listed in QA-02 to QA-13.
- **HTTP status:** varies: 500 (missing table or column), 503 (missing function).
- **Sanitised errors:** `42703 column media.sha256 does not exist`, `PGRST205` (table not found), `PGRST204` (column not found), `PGRST202` (function not found).
- **Root cause (confirmed):** these migrations were never applied to live:
  - `20261223000800_save_post`
  - `20261224000100_public_complaints`
  - `20261225000100_posts_and_media`
  - `20261225000200_site_content`
  - `20261225000300_media_visibility`
  - `20261225000400_staff_and_reports`
  - `20261225000500_kannada_remarks`
  - `20261225000600_citizen_remarks_kn`
  - `20261226000100_tracking_challenge_phone`
- **Source:** `supabase/migrations/`.
- **Database dependency:** see section 4.
- **Recommended correction:** back up the live database, then apply the 9 migrations in filename order. This needs the owner's explicit approval. Afterwards, rerun the read-only schema comparison and the LIVE smoke tests.
- **Screenshot:** [admin-dashboard.png](qa-evidence/admin-dashboard.png).

### QA-02: Photo uploads fail everywhere (P1)

- **Module:** Media; every photo field (works, events, meetings, upcoming projects, news, albums, publications, homepage).
- **Page URL:** `/admin/upcoming-projects/new` (any editor with a photo field). API: `POST /api/v1/admin/media`.
- **Action:** choose a JPEG, PNG or WebP photograph.
- **Expected:** the photo is converted to WebP, stored, and shown in the editor (HTTP 201).
- **Actual:** the editor shows "Internal server error". The API returns 500 `DATABASE_ERROR`, "Internal server error". The result was the same for JPEG, PNG, WebP and a repeated JPEG.
- **Reproduction:**
  1. Sign in on LIVE.
  2. Open Upcoming projects, then Add.
  3. Choose any JPEG under 10 MB.
- **HTTP status:** 500.
- **Sanitised error (server log):** `42703 column media.sha256 does not exist`.
- **Root cause (confirmed):** `findMatches` selects `sha256` and `perceptual_hash` from `media` before the file is stored ([modules/media/hash.ts:30](../../modules/media/hash.ts#L30), called from [app/api/v1/admin/media/route.ts:28](../../app/api/v1/admin/media/route.ts#L28)). Both columns come from migration `20261225000100_posts_and_media.sql`.
- **Database dependency:** `media.sha256`, `media.perceptual_hash`, `media.category`, `media.approval_status`.
- **Not affected on LIVE (these pass):**
  - GIF refused in the browser ("Use a JPEG, PNG or WebP photograph.") and by the API (415).
  - Text file renamed to `.jpg` refused (415).
  - Missing or private bucket refused (400).
  - File over 10 MB refused (413).
  - Nothing reaches Storage, so no orphan files are left.
- **LOCAL (migrations applied):** all of these pass:
  - JPEG, PNG and WebP each return 201 and are stored as WebP.
  - A repeated upload is flagged as a duplicate (similar matches found).
  - The public image URL returns 200 `image/webp`.
  - Two photos attached to an upcoming project survive editing, publishing and completion.
- **Recommended correction:** apply QA-01. No code change is needed for the upload itself. See QA-18 for the unhelpful message.
- **Screenshots:** [upload-ui-jpeg-upcoming-projects-new.png](qa-evidence/upload-ui-jpeg-upcoming-projects-new.png), [upload-ui-gif-upcoming.png](qa-evidence/upload-ui-gif-upcoming.png).

### QA-03: Admin dashboard and media library do not load (P1)

- **Module:** Dashboard, Media library.
- **Page URL:** `/admin`, `/admin/dashboard`, `/admin/media`.
- **Action:** sign in (the dashboard is the landing page) or open Media library.
- **Expected:** the dashboard figures and the photo library are shown.
- **Actual:** "This page could not be loaded. The database may be unreachable. Nothing was changed."
- **Reproduction:** sign in on LIVE.
- **HTTP status:** 200 page with the error boundary; the server query fails with 500.
- **Sanitised error:** `42703 column media.category does not exist`.
- **Root cause (confirmed):** the media list selects `category` and `approval_status` ([modules/media/queries.ts:27](../../modules/media/queries.ts#L27)). The dashboard uses the same columns.
- **Database dependency:** `media.category`, `media.approval_status`, and the function `media_usage` (`20261225000100`, `20261225000300`).
- **LOCAL:** the dashboard and media library load. Photo review (category and approval) saves. "Delete permanently" asks for confirmation and removes the row.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [admin-dashboard.png](qa-evidence/admin-dashboard.png), [admin-media.png](qa-evidence/admin-media.png).

### QA-04: Completed works, events, meetings and upcoming projects cannot be saved (P1)

- **Module:** Content editor (`PostEditor`), all four sections.
- **Page URL:** `/admin/works/new`, `/admin/upcoming-projects/new` (same code for `/admin/events/new` and `/admin/public-meetings/new`).
- **Action:** type a `QA_TEST_` title, then press Save draft.
- **Expected:** a draft is saved and the editor reports "Saved."
- **Actual:** "The database is missing an update. Run the latest file in supabase/migrations." Nothing is saved.
- **Reproduction:** open Completed works, then Add, type a title and press Save draft.
- **HTTP status:** server action error 503 (`DATABASE_UPDATE_REQUIRED`).
- **Sanitised error:** `PGRST202` (function `save_post` not found).
- **Root cause (confirmed):** [modules/cms/actions.ts:31](../../modules/cms/actions.ts#L31) calls `rpc("save_post")`, created in `20261223000800` and replaced in `20261225000100`.
- **Database dependency:** function `save_post`; columns `posts.location_en`, `location_kn`, `event_date`, `start_date`, `completion_date`, `budget`, `source_url`.
- **Impact:** the upcoming-to-completed workflow cannot run on LIVE.
- **LOCAL:** passes end to end:
  - Upcoming project: create with Kannada title and 2 photos, reload, edit, change stage, publish.
  - It appears on `/upcoming` and `/kn/upcoming`.
  - "Mark as completed" opens a confirmation. "Go back" leaves the record unchanged. "Complete and publish" moves it to completed works.
  - After completion there is still one record, with the same photos and text. It is shown on `/works` and gone from `/upcoming`.
  - "Complete as draft" keeps the project private.
  - Archive hides it publicly.
  - Events and public meetings: create and publish, then shown on `/inaugurations` and `/meetings`.
- **Recommended correction:** apply QA-01.
- **Screenshots:**
  - [cms-save-works.png](qa-evidence/cms-save-works.png)
  - [cms-save-upcoming-projects.png](qa-evidence/cms-save-upcoming-projects.png)
  - [local-mark-completed-dialog.png](qa-evidence/local-mark-completed-dialog.png)
  - [local-mark-completed.png](qa-evidence/local-mark-completed.png)

### QA-05: News module fails, admin and public (P1)

- **Module:** News.
- **Page URL:** `/admin/news`, `/admin/news/new`, `/news`, `/kn/news`.
- **Action:** open the list; save a `QA_TEST_` draft with a date; open the public news page.
- **Expected:** the list loads, the draft saves, and the public page lists published news.
- **Actual:**
  - Admin list: "This page could not be loaded".
  - Save: "Something went wrong. Nothing was changed. Try again."
  - Public pages: "Temporarily unavailable".
- **Reproduction:** open News in the admin panel, or `/news` on the site.
- **HTTP status:** 500 (query); 200 page with the error boundary.
- **Sanitised error:** `PGRST205` (table `news` not found).
- **Root cause (confirmed):** the `news` table is created in `20261225000200_site_content.sql`. Callers: [modules/news/queries.ts:12](../../modules/news/queries.ts#L12), [modules/news/actions.ts:13](../../modules/news/actions.ts#L13), [modules/site/queries.ts:189](../../modules/site/queries.ts#L189).
- **Database dependency:** table `news`.
- **LOCAL:** passes. Create draft, publish, shown on `/news` and `/kn/news` (Kannada title), delete with confirmation, gone from the public page.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [admin-news.png](qa-evidence/admin-news.png), [cms-save-news.png](qa-evidence/cms-save-news.png), [public-en-news.png](qa-evidence/public-en-news.png), [public-kn-news.png](qa-evidence/public-kn-news.png).

### QA-06: Photo albums and gallery fail, admin and public (P1)

- **Module:** Albums and gallery.
- **Page URL:** `/admin/albums`, `/gallery`, `/kn/gallery`.
- **Action:** open the album list and the public gallery.
- **Expected:** albums are listed and shown.
- **Actual:** the admin list shows "This page could not be loaded". The public gallery shows "Temporarily unavailable" at every tested width (320 to 1440 px).
- **Reproduction:** open `/gallery`.
- **HTTP status:** 500 (query); 200 page with the error boundary.
- **Sanitised error:** `PGRST205` (table `albums` not found).
- **Root cause (confirmed):** tables `albums` and `album_media` and the function `save_album` come from `20261225000200`. Callers: [modules/albums/queries.ts:13](../../modules/albums/queries.ts#L13), [modules/site/queries.ts:214](../../modules/site/queries.ts#L214), [modules/albums/actions.ts:14](../../modules/albums/actions.ts#L14).
- **Database dependency:** tables `albums` and `album_media`; function `save_album`.
- **Not tested on LIVE:** the album save. My script did not find the album form fields. The save cannot succeed while the table is missing.
- **LOCAL:** passes. Create with 2 photos and publish; shown on `/gallery` and `/kn/gallery`; delete; gone from the gallery.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [admin-albums.png](qa-evidence/admin-albums.png), [public-en-gallery.png](qa-evidence/public-en-gallery.png), [responsive-gallery-390.png](qa-evidence/responsive-gallery-390.png).

### QA-07: Publications fail, admin and public (P1)

- **Module:** Publications.
- **Page URL:** `/admin/publications`, `/admin/publications/new`, `/publication`, `/kn/publication`.
- **Action:** open the list; save a `QA_TEST_` draft; open the public page.
- **Expected:** the list loads, the draft saves, and the public page lists books.
- **Actual:**
  - Admin list: "This page could not be loaded".
  - Save: "Something went wrong. Nothing was changed. Try again."
  - Public pages: "Temporarily unavailable".
- **Reproduction:** open Publications, then Add, type a title and press Save draft.
- **HTTP status:** 500 (query); 200 page with the error boundary.
- **Sanitised error:** `PGRST204` (column not found). The insert sends `language`, `author_en` and other columns that do not exist on LIVE.
- **Root cause (confirmed):** 12 `publications` columns come from `20261225000200`. Callers: [modules/publications/actions.ts:13](../../modules/publications/actions.ts#L13), [modules/site/queries.ts:157](../../modules/site/queries.ts#L157).
- **Database dependency:** `publications.language`, `author_en`, `author_kn`, `published_on`, `pdf_original_filename`, `pdf_file_size`, `allow_download`, `download_count`, `display_order`, `created_by`, `updated_by`, `deleted_at`; function `record_publication_download`.
- **LOCAL:** passes:
  - Create, publish; shown on `/publication` and `/kn/publication`.
  - PDF upload accepted; a fake PDF is refused with 415.
  - The public download redirects (302) and the download count goes to 1.
  - Delete removes it from the public page.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [admin-publications.png](qa-evidence/admin-publications.png), [cms-save-publications.png](qa-evidence/cms-save-publications.png), [public-en-publication.png](qa-evidence/public-en-publication.png).

### QA-08: Constituency fails, admin and public (P1)

- **Module:** Constituency profile and figures.
- **Page URL:** `/admin/constituency`, `/constituency`, `/kn/constituency`.
- **Action:** open the admin page and the public page.
- **Expected:** the profile and figures can be edited and are shown publicly.
- **Actual:** the admin page shows "This page could not be loaded". The public page fails: the Kannada page shows the error page, and the server log shows the same failure for English.
- **HTTP status:** 500 (query).
- **Sanitised error:** `PGRST205` (table `constituency_profile` not found).
- **Root cause (confirmed):** tables `constituency_profile` and `constituency_stats` come from `20261225000200`. Callers: [modules/constituency/queries.ts:9](../../modules/constituency/queries.ts#L9), [modules/site/queries.ts:241](../../modules/site/queries.ts#L241).
- **Database dependency:** tables `constituency_profile` and `constituency_stats`.
- **LOCAL:**
  - Profile save persists.
  - "Show on website" is off by default. Once ticked, `/constituency` shows the profile.
  - A figure saves. Its public display was not checked; the test saved it as not public.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [admin-constituency.png](qa-evidence/admin-constituency.png), [public-kn-constituency.png](qa-evidence/public-kn-constituency.png).

### QA-09: Public home page fails in English and Kannada (P1)

- **Module:** Public website, home.
- **Page URL:** `/`, `/kn`.
- **Action:** open the home page.
- **Expected:** the home page with its sections.
- **Actual:** the Kannada home shows "Temporarily unavailable". The English capture was inconclusive in the browser (blank during a client redirect), but the server log shows the same query failures for `/`.
- **HTTP status:** 200 page with the error boundary.
- **Root cause (confirmed by server log):** the home page loads sections backed by the missing objects in QA-05 to QA-08, through `getSiteData` in [modules/site/queries.ts](../../modules/site/queries.ts).
- **Database dependency:** as QA-05 to QA-08.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [public-kn-home.png](qa-evidence/public-kn-home.png), [responsive-home-390.png](qa-evidence/responsive-home-390.png).

### QA-10: Citizens cannot submit complaints (P1)

- **Module:** Complaint submission.
- **Page URL:** `/services` (complaint wizard). API: `POST /api/v1/complaints`.
- **Action:** submit one synthetic `QA_TEST_` complaint through the API.
- **Expected:** 201 with a complaint number (`RSM-YYYY-NNNNNN`).
- **Actual:** "The database is missing an update. Run the latest file in supabase/migrations." No complaint was created.
- **HTTP status:** 503 (`DATABASE_UPDATE_REQUIRED`).
- **Sanitised error:** `PGRST202` (function `consume_rate_limit` not found).
- **Root cause (confirmed):** the submission rate limit runs first and calls `consume_rate_limit` ([modules/complaints/public-service.ts:49](../../modules/complaints/public-service.ts#L49)). It comes from `20261224000100_public_complaints.sql`.
- **Database dependency:** function `consume_rate_limit`.
- **LOCAL:** passes:
  - The UI wizard at 390 px works: category, details with department and photo, contact and consent, review, submit, then a complaint number.
  - The API submission with a photo stores the evidence privately.
  - An invalid phone number and missing consent are refused with 400.
- **Recommended correction:** apply QA-01.
- **Screenshot:** [local-complaint-wizard-result.png](qa-evidence/local-complaint-wizard-result.png) (LOCAL).

### QA-11: Complaint tracking (SMS code) unavailable (P1)

- **Module:** Complaint tracking.
- **Page URL:** `/services` (Track my complaint). API: `POST /api/v1/complaints/track`.
- **Action:** request a code for a synthetic reference that does not exist (`RSM-2026-999999`).
- **Expected:** a challenge is returned. An SMS is sent only when the reference and phone match.
- **Actual:** "Online tracking is not available yet. Please contact the office."
- **HTTP status:** 503 (`SMS_NOT_CONFIGURED`).
- **Root cause (confirmed):** the server running against LIVE has no SMS provider configured ([lib/sms.ts:14-30](../../lib/sms.ts#L14-L30)). Behind it, the tracking functions are also missing from LIVE.
- **Database dependency:** functions `create_tracking_challenge`, `get_tracking_challenge_phone`, `verify_tracking_challenge`, `get_tracking_session` (`20261224000100`, `20261226000100`).
- **External service:** an SMS webhook or Twilio Verify (see section 5).
- **LOCAL (simulated SMS):** passes:
  - A code is requested and captured by the fake gateway.
  - A wrong code is refused (401), and a used code cannot be reused.
  - With the right code, the citizen sees the status and timeline.
  - After staff resolve the complaint, the citizen sees "resolved", the Kannada remark and the resolution photo.
  - Feedback is saved. Reopen works and sets the status to `reopened`.
  - A wrong phone number gets a challenge but no SMS, so the endpoint does not reveal which numbers exist.
- **Recommended correction:** configure one SMS provider, then apply QA-01.

### QA-12: Complaint CSV export fails (P1)

- **Module:** Complaint reports.
- **Page URL:** API `GET /api/v1/admin/complaints/export?from=2026-01-01&to=2026-12-31`.
- **Action:** export a date range as super admin. Only the status, type and size of the response were recorded.
- **Expected:** a CSV file.
- **Actual:** JSON error `DATABASE_UPDATE_REQUIRED`.
- **HTTP status:** 503.
- **Root cause (confirmed):** the function `complaint_report` comes from `20261225000400_staff_and_reports.sql`. Caller: [app/api/v1/admin/complaints/export/route.ts](../../app/api/v1/admin/complaints/export/route.ts).
- **Database dependency:** function `complaint_report`.
- **LOCAL:** passes. The export returns 200 `text/csv` with the expected header, and a reversed date range is refused with 400.
- **Recommended correction:** apply QA-01.

### QA-13: Complaint stories and public department list missing (P2)

- **Module:** Public collections and the complaint form.
- **Page URL:** `/works`, `/inaugurations`, `/meetings`, `/upcoming`, `/services`, `/contact`, and the `/kn` versions.
- **Actual:** the pages load. Complaint success stories are missing, and the optional department list is absent from the complaint form.
- **Sanitised error (server log, handled):** `[Site] departments` and `[Site] stories`: the functions `get_public_departments` and `get_public_story_ids` were not found.
- **Root cause (confirmed):** both functions come from `20261224000100`. Caller: [modules/site/queries.ts:257](../../modules/site/queries.ts#L257).
- **LOCAL:**
  - The department list appears once a department exists.
  - A story prepared from a resolved complaint stays private until approved. After approval it appears on `/services` without the citizen's name.
- **Recommended correction:** apply QA-01.
- **Screenshots:** [public-en-works.png](qa-evidence/public-en-works.png), [public-en-services.png](qa-evidence/public-en-services.png).

### QA-14: Unknown addresses return HTTP 200 instead of 404 (P2)

- **Module:** Public routing.
- **Page URL:** `/no-such-page`, `/kn/no-such-page`, `/works/extra`, `/api`, `/api/session`.
- **Expected:** HTTP 404 with the "Page not found" page.
- **Actual:** HTTP 200. The not-found content arrives after streaming has started. Search engines and uptime monitors see these addresses as valid pages.
- **Root cause (confirmed in Phase 02C/02D):** `app/[[...slug]]/loading.tsx`, added by the merge, makes the route stream, so `notFound()` can no longer set the status. It also turns server redirects into client redirects (status 200), which drop URL fragments.
- **Recommended correction:** Phase 02D option A: remove `loading.tsx` before committing the merge. This decision is still pending with the owner.
- **Signed-in admin:** unknown admin sections show "Not found" (HTTP 200). Signed out, they redirect to sign-in.

### QA-15: `next dev` fails with the default bundler (P2)

- **Module:** Developer tooling.
- **Action:** `npm run dev` in `portal/`.
- **Actual:** Turbopack refuses `proxy.ts`: "Specified module format (CommonJs) is not matching the module format of the source code (EcmaScript Modules)".
- **Root cause (confirmed):** `portal/package.json` declares `"type": "commonjs"`, and `proxy.ts` is an ES module.
- **Impact:** before the admin sign-in repair, the real-environment server could not start, which led to testing against the wrong servers.
- **Recommended correction:** start dev with `next dev --webpack`, or remove `"type": "commonjs"`. Both change files that are part of the merge, so they need the lead's decision.

### QA-16: Supabase Auth URLs do not match the app address (P2)

- **Module:** Authentication (password recovery and invitations).
- **Action:** send a recovery link from the Supabase Dashboard.
- **Expected:** the link opens the app's reset-password page.
- **Actual (before the repair):** the link opened the Site URL, where nothing was listening.
- **Current state:**
  - The unstaged auth fixes forward these links to `/admin/confirm` and then `/admin/reset-password`. LOCAL recovery test: 3 of 3 passed.
  - The Supabase settings still need the owner's change: Site URL `http://localhost:3000` (or the production domain), and Redirect URLs including `http://localhost:3000/admin/auth/callback` (and the production equivalent).
- **Recommended correction:** the owner updates Authentication, URL Configuration in the Supabase Dashboard.

### QA-17: Citizens get no message when their complaint status changes (P2, missing functionality)

- **Module:** Complaint notifications.
- **Action:** LOCAL: move a complaint from received to under review to resolved.
- **Expected (if required):** the citizen receives an SMS on each status change.
- **Actual:** no message is sent. The only SMS in the code is the tracking code ([lib/sms.ts:35](../../lib/sms.ts#L35)). The fake gateway captured 1 message per run, of type `otp`.
- **Recommended correction:** confirm whether status notifications are required. If they are, add a notification step to the status update and decide its wording in English and Kannada.

### QA-18: Database update errors show misleading messages (P3)

- **Module:** Error handling (UI/UX).
- **Actual:**
  - Photo upload shows "Internal server error". This is the message the owner reported.
  - News and publication saves show "Something went wrong".
  - Admin pages say "The database may be unreachable", but the database is reachable; only its schema is old.
- **Root cause (confirmed):** [lib/supabase/db-error.ts](../../lib/supabase/db-error.ts) maps only `PGRST202` to the clear "database is missing an update" message (around line 35). `PGRST204`, `PGRST205` and `42703` fall through to the generic "Database request failed" (around line 49). [app/admin/(panel)/error.tsx:7](../../app/admin/(panel)/error.tsx#L7) always blames reachability.
- **Recommended correction:** map `PGRST204`, `PGRST205`, `42703` and `42P01` to `DATABASE_UPDATE_REQUIRED`, and reword the admin error page.

### QA-19: A publication can be published without its PDF (P3)

- **Module:** Publications (LOCAL).
- **Actual:** a publication with no PDF was published and listed publicly. The form says "Save it first. You can then upload the PDF and publish it."
- **Recommended correction:** decide whether a PDF is required. If it is, disable Publish until a PDF exists.

### QA-20: Public bucket size limit is below the app's upload limit (P3)

- **Module:** Storage configuration (read-only check).
- **Actual:** `public-portfolio`, `profile-images` and `website-assets` allow at most 5 MB. The app accepts photos up to 10 MB, but stores them as compressed WebP, which is normally much smaller. A failure was not reproduced.
- **Recommended correction:** keep it in mind if very large photos fail after QA-01 is fixed. Raise the bucket limit only if that happens.

## 4. Missing database dependencies (LIVE)

All of these are created by the 9 pending migrations listed in QA-01.

| Kind | Missing on LIVE | Created by |
|---|---|---|
| Tables | `news`, `albums`, `album_media`, `constituency_profile`, `constituency_stats` | `20261225000200` |
| Columns | `media`: `category`, `approval_status`, `sha256`, `perceptual_hash`, `reviewed_by`, `reviewed_at` | `20261225000100` |
| | `posts`: `location_en`, `location_kn`, `event_date`, `start_date`, `completion_date`, `budget`, `source_url` | `20261225000100` |
| | `publications`: 12 columns (see QA-07) | `20261225000200` |
| | `profiles`: `deactivated_at`, `deactivated_by` | `20261225000400` |
| | `complaint_history`: `public_remarks_kn` | `20261225000400` |
| Functions | `save_post` | `20261223000800`, `20261225000100` |
| | `consume_rate_limit`, `create_tracking_challenge`, `verify_tracking_challenge`, `get_tracking_session`, `get_public_departments`, `get_public_story_ids` | `20261224000100` |
| | `save_album`, `record_publication_download` | `20261225000200` |
| | `media_usage` | `20261225000300` |
| | `complaint_report` | `20261225000400` |
| | `get_tracking_challenge_phone` | `20261226000100` |

The only LIVE-only object is the function `rls_auto_enable`; there are no LIVE-only tables. Storage: all 7 expected buckets exist.

Correction to an earlier probe: a read-only probe before this phase reported `constituency_profile` as present. The OpenAPI schema shows it is missing. The table above uses the OpenAPI result.

## 5. Required environment configuration

Names only; no values were read or printed.

- **SMS provider (needed for tracking):** either `SMS_WEBHOOK_URL` and `SMS_WEBHOOK_TOKEN`, or `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID`. The LIVE server reports `SMS_NOT_CONFIGURED`.
- **`APP_URL`:** the local launcher sets it to `http://localhost:3000`. Each deployment must set it to its own public address, because links in emails use it.
- **Supabase Auth Dashboard:** Site URL and Redirect URLs, as in QA-16.
- **Dev start command:** `next dev --webpack`, with `NODE_OPTIONS` unset (QA-15).

## 6. Blocked and untested

| Item | Reason |
|---|---|
| Any successful write on LIVE (content, photos, complaints, staff) | Blocked by QA-01 |
| Complaint status changes, assignment, closing and stories on LIVE | Only real complaints exist; tested LOCAL instead |
| Staff invitation, role change and access switch-off on LIVE | Creating accounts and changing permissions is not allowed; the invitation was tested LOCAL |
| Sign-out on LIVE | Would end the owner's session; tested LOCAL |
| Password change, session expiry and idle timeout | Not tested |
| Real SMS and email delivery | Not allowed; simulated LOCAL |
| Media alt-text save | Two script errors on LOCAL; stopped at the two-attempt limit |
| Constituency figure on the public page | The LOCAL figure was saved as not public |
| Event and meeting edit pages | Not opened (same editor as works) |
| The `admin/` application added by the merge | Outside this audit's scope |
| Merged code on a local database | The LOCAL build predates the merge |
| Accessibility (keyboard, screen reader) and performance | Not covered in this phase |

## 7. Recommended repair sequence

1. **Database (QA-01):** with the owner's approval, back up LIVE and apply the 9 migrations in filename order. Rerun the read-only schema comparison. This alone should clear QA-02 to QA-10, QA-12 and QA-13.
2. **LIVE smoke test:** upload one photo, save and delete one `QA_TEST_` draft per module, submit one `QA_TEST_` complaint, and open every public page in English and Kannada. Remove the test records afterwards.
3. **SMS provider (QA-11):** set one provider's variables and restart the server. Test tracking with a phone the office controls.
4. **Supabase Auth URLs (QA-16):** the owner updates the Dashboard; then test a recovery email.
5. **Merge decision (QA-14):** approve Phase 02D option A, remove `loading.tsx`, rebuild, and commit the merge.
6. **Code fixes:** QA-18 (error mapping), QA-15 (dev command), and review and commit the unstaged admin sign-in fixes.
7. **Product decisions:** QA-17 (status notifications) and QA-19 (publishing without a PDF).
8. **Re-run this audit on LIVE** for the items in section 6, with cleanup.

## 8. Findings by category

- **Frontend errors:** QA-03, QA-05 to QA-09 (error pages caused by database failures), QA-14.
- **Backend errors:** QA-04, QA-10 (server actions and services stopped by missing functions).
- **API errors:** QA-02 (500), QA-10 (503), QA-11 (503), QA-12 (503).
- **Database errors:** QA-01 (root), and QA-02 to QA-13 as its effects.
- **Storage errors:** QA-02 (fails before Storage; nothing stored), QA-20.
- **Authentication errors:** QA-16. Sign-in itself works on LIVE.
- **UI/UX errors:** QA-18, QA-19.
- **Missing functionality:** QA-17.
- **External service configuration:** QA-11 (SMS), QA-16 (Supabase Auth URLs).

## 9. What works (summary of passes)

LIVE:

- The owner signs in and stays signed in across reloads.
- Signed out, all 22 admin routes redirect to sign-in, and the 4 admin APIs return 401.
- Upload validation works: wrong type, fake image, bad bucket and oversize files are all refused.
- These admin pages load: complaints, works, events, meetings, upcoming, archive, homepage, departments, staff, settings, and the 7 "new" forms.
- Public pages that load: About, Privacy and Accessibility in both languages.
- No horizontal scrolling at 320 to 1440 px on the pages that render.
- 29 internal links checked, none broken. The health check returns 200.

LOCAL (all 16 migrations applied):

- All CMS modules pass create, edit, publish, bilingual public display, archive and delete.
- The upcoming-to-completed workflow, with confirmation and its cancel path, passes.
- Photo uploads pass.
- The complaint system passes end to end: wizard, evidence, simulated SMS code, staff status changes with English and Kannada remarks, assignment, resolution photo, citizen view, feedback, reopen, close, stories and CSV export.
- Role limits hold: the content editor cannot open complaints, and the complaint officer cannot open works.
- Sign-out works. A wrong password shows "The email or password is incorrect."
- The admin layout does not scroll sideways at 320 to 1024 px; the menu collapses behind a button.
