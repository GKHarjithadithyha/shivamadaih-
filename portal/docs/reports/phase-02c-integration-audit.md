# Phase 02C: remote integration audit

Date: 2026-12-24. Audit only: no merge, rebase, cherry-pick, reset or code change was made. The only write was `git fetch origin main`.

Readers: the project owner, Rasswanth (public site and office tools) and the integration developers.

## 1. Commits

| Item | Value |
| --- | --- |
| Local branch | `integration/full-fixes` (clean before this report was added) |
| Local checkpoint | `e6142a2` fix: complete integration and verification hardening |
| Its parent | `57cb97a` (pushed as `origin/integration/backend-cms-grievance`) |
| Remote `main` | `45dcc55e1b56e708319b16ae169d20f9e295ba7f` (rasswanth33-lab, 2026-12-24 11:56 +0530): "Refine bilingual portfolio UI, add scrolling galleries and separate office tools" |
| Common ancestor | `718384bf9b24fe207d2a8ae911bad5102515ac26` |

## 2. Divergence

- Local only: 2 commits (`57cb97a`, `e6142a2`). 265 paths changed from the ancestor: 234 added, 11 modified, 20 deleted, all under `portal/`.
- Remote only: 1 commit (`45dcc55`). 58 paths changed, +3709 / −355 lines.
- A trial merge in memory (`git merge-tree`, nothing written to the working tree or refs) reports **21 conflicts**. Section 6 lists them.

## 3. Remote-only changes (`45dcc55`)

**New `admin/` app (port 3001, intended for `admin.mlaname.in`).** It is the old office panel moved out of `portal/`:

- `admin.tsx` and `editor.tsx` (renamed from `portal/app/`), `office-access.tsx` and a `/login` page.
- Its own `lib/db.ts`, `workflow.ts` and `prd.ts`, `/api` and `/api/media` routes, and a `proxy.ts`.
- It reads and writes `public.records` with the **publishable key plus the signed-in user's token**, so RLS applies. The service-role key is no longer used here.
- One administrator only (`ADMIN_USER_ID`), with TOTP MFA required (`aal2`).

**New `backend/` folder:**

- `schema.sql` (moved from `portal/`): `records`, `office_roles`, `public.rate_limits`, `permit_request()`, and a private `publications` bucket.
- New `admin.sql`: `portal_owner`, `is_portal_admin()` (needs `aal2`), full `records` access for that owner, and an owner policy on the `publications` bucket.
- `classify-queue.cjs` and `import-media.cjs` (moved): CLIP photo classification and a Cloudinary plus `records` seed.
- New `test.cjs` (browser test for both apps) and `PRD-review.md` (Rasswanth's PRD mapping and remaining production work).

**`portal/` (public site, old data model):**

- Office access removed from the public site: no admin link, no `/admin` page, `/api/session` deleted, the `/api` route keeps resident actions only, and `/api/media` serves published photos only.
- **Scrolling photo strip** (`PhotoStrip` in `widgets.tsx`): it auto-scrolls, has previous and next buttons, and pauses on hover, focus, touch and reduced motion.
- **Per-section curated albums**: Works, Inaugurations and Public Meetings show that category's curated albums inline, and the home page uses the strip.
- **Photo location captions**: images carry `location` and `locationKn`; captions show in the strip, the album grid and the viewer.
- Complaint tracking:
  - Shows the office ID and a "Current status" label, and lists the timeline newest first.
  - Clipboard failure shows "copy manually".
  - After the 15-minute expiry the reference is kept.
- Footer phone, email and social links are now `tel:`, `mailto:` and link elements.
- The public page refreshes itself every 60 s while visible (`router.refresh`).
- New bilingual `loading.tsx` and `error.tsx`; `Complaints` loads client-side with a loading message.
- A hard-coded biography fallback (EN and KN) is used when the profile is empty.
- **Hero video pause button removed.**
- `visible()` now also requires `published` on profile and settings, and skips deleted images.
- `.vercelignore` files; `portal/.env.example` now uses `SITE_URL=https://mlaname.in`; the `test` script now runs `../backend/test.cjs`.

No credentials were found in the remote commit. The scan covered JWTs, `sb_` keys, database URLs, Twilio SIDs, Cloudinary URLs and private keys.

## 4. Local-only changes (`57cb97a` and `e6142a2`)

- 30-table Supabase schema in 16 migrations, with RLS on every table, audit, a complaint workflow, storage policies and 7 buckets.
- Public bilingual site (`components/site/*`) reading the new tables, with `/api/v1/*` routes for complaints, tracking, publications and media.
- Admin panel at `/admin` with Supabase Auth, three roles (`super_admin`, `content_editor`, `complaint_officer`) and 12 sections.
- Twilio Verify OTP (webhook fallback), `check:env`, `verify:migrations` and a read-only `inspect_live.sql`.
- 109 tests, a typecheck, lint with 0 errors, a build, a concurrency test and a 54-step browser check.
- The 20 deleted files are covered in section 5.

## 5. Deleted-file impact (`57cb97a..e6142a2`)

No application code imports a deleted file. Only Rasswanth's old browser tests call the retired routes: `portal/test.cjs`, `test-book.cjs`, `test-mobile.cjs`, `test-office.cjs` and `test-prd.cjs`. `Design-handoff.html` also still names the old paths in its text. None of these is part of the build.

| Deleted file | Replacement in the integrated app | Gap |
| --- | --- | --- |
| `app/layout.tsx` | `app/[[...slug]]/layout.tsx` (public) and `app/admin/layout.tsx` (admin): two root layouts | None |
| `app/portal.tsx` | `components/site/portal.tsx` | Footer phone and email are plain text, not links |
| `app/public-sections.tsx` | `components/site/sections.tsx` | No per-section curated albums or photo strip (section 8) |
| `app/collection.tsx` | `components/site/collection.tsx` | None |
| `app/widgets.tsx` | `components/site/gallery.tsx`, `contact-form.tsx`, `api.ts`; photos are public Storage URLs | No photo strip or location captions |
| `app/complaints.tsx` | `components/site/complaints.tsx` (GPS, camera, consent, OTP, timeline, feedback and reopen are present) | No clipboard fallback; no "Current status" label |
| `app/hero-video.tsx` | `components/site/hero-video.tsx`, which keeps the pause button | None |
| `app/style.css`, `app/prd.css` | `components/site/style.css`, `prd.css`, loaded only by the public layout | Strip and caption styles missing |
| `app/admin.tsx`, `app/editor.tsx`, `app/office-access.tsx` | `app/admin/(auth)/*` and `app/admin/(panel)/*` (12 sections), `components/admin/*` | No phone or desktop content preview; no photo location field |
| `app/api/route.ts` | Complaints: `/api/v1/complaints`, `/track`, `/track/verify`, `/track/respond`. Contact: `/api/v1/complaints`. Sign-in and recovery: Supabase Auth. Content: server actions in `modules/*`. Upload: `/api/v1/admin/media` | No SMS or WhatsApp notice to the citizen on "Resolved" (old `OFFICE_MESSAGE_WEBHOOK`); `modules/notifications` is still a placeholder |
| `app/api/book/route.ts` | `/api/v1/publications/[id]/download`, `/api/v1/admin/publications/[id]/pdf` | None |
| `app/api/media/route.ts` | Public buckets for approved media; private complaint evidence through signed URLs (staff), plus resolution photos for a verified citizen | None |
| `app/api/session/route.ts` | Supabase session in `proxy.ts` and `requireStaffPage` | None |
| `lib/db.ts` | `lib/supabase/*`, `lib/storage/*` and the 30 tables (replaces the `records` JSON store, Cloudinary and the HMAC cookie) | Content in `records` and Cloudinary is not migrated (section 8) |
| `lib/prd.ts` | `complaint_categories` table, `constants/complaints`, `lib/auth` permissions and RLS `can_access_complaint` | None |
| `lib/shared.ts` | Page map in `components/site`; visibility from RLS and `publication_status` | Tamil dropped on purpose (`/ta` redirects) |
| `lib/workflow.ts` | `modules/complaints/public-service.ts`, `lib/sms.ts`, the publications module | Same resolution notice gap |

**Restoring any deleted file: not needed.** Every deleted file has an equivalent. Restoring them would bring back the forbidden `records`, `office_roles` and `rate_limits` schema and the HMAC login. The gaps above are new work on the new design.

**External integrations on the old routes:** only `OFFICE_MESSAGE_WEBHOOK` and `MESSAGE_TOKEN` (outgoing). Nothing outside the repository calls the old `/api` routes, as far as the code shows.

## 6. Conflicts

**21 conflicts in the trial merge.**

| Path | Kind | Resolution |
| --- | --- | --- |
| `admin/app/admin.tsx`, `admin/app/editor.tsx` | rename/delete (we deleted the old copies; remote moved them to `admin/`) | Keep the remote `admin/` versions. They belong to Rasswanth's separate app. |
| 13 old `portal/app/*.tsx`, `prd.css` and `portal/lib/*.ts` files | modify/delete | Keep the deletion, after porting the UI changes from section 3 into `components/site/*` |
| `portal/app/[[...slug]]/page.tsx`, `error.tsx` | content, add/add | Keep ours. Add a bilingual `loading.tsx` adapted to our routing: we have no `x-language` header. |
| `portal/app/robots.ts`, `sitemap.ts` | content | Keep ours. `/admin` is on the same host here, so `robots.txt` must keep disallowing it. |
| `portal/.env.example`, `portal/package.json` | content | Keep ours (Supabase, Twilio, Vitest scripts). Remote values belong to the old model. |

These merge cleanly: the root `.gitignore`, all of `admin/` and `backend/`, `portal/.vercelignore`, `loading.tsx`, and the removal of `portal/schema.sql`, `classify-queue.cjs` and `import-media.cjs`.

**Conflicts between the two designs (not textual):**

1. **Data model.** The remote public site and admin app use `public.records` (JSON) and Cloudinary; ours uses normalized tables and Supabase Storage. Two admin panels would edit two stores, and the public site would show only one of them.
2. **Live database.** `PRD-review.md` says to apply `backend/schema.sql` and `admin.sql` to the same Supabase project. Doing so would add `records`, `office_roles`, `public.rate_limits` and `portal_owner` beside our tables. The project rules forbid that schema. Both sides also create a `publications` bucket: remote makes it private, ours makes it public with PDF upload. Whichever runs first decides.
3. **Admin model.** Remote has one owner with MFA, no invitations and a separate subdomain. Ours has three roles, invitations, no MFA requirement yet, and `/admin` on the same app.
4. **Accessibility.** Remote removed the hero video pause button, and the photo strip has no pause button. WCAG 2.2.2 (Pause, Stop, Hide) needs one for motion that starts by itself and lasts over 5 seconds.

## 7. Recommended strategy

Use the integrated app (`portal/`, normalized schema, `/admin` on the same app) as the baseline. **Merge** `origin/main` into it; do not rebase, because `57cb97a` is already pushed. Do the merge on a new local branch, so `e6142a2` stays as the checkpoint.

| Remote change | Decision |
| --- | --- |
| Photo strip, per-section curated albums, location captions, their CSS | **Adapt** into `components/site/*`; add a pause button to the strip |
| Tracking display: office ID, "Current status", newest first, clipboard fallback, keep reference after expiry | **Adapt** |
| Footer `tel:` and `mailto:` links, bilingual `loading.tsx`, client-only complaint form with a loading message | **Adapt** |
| 60 s `router.refresh` | **Replace** with server revalidation of the public pages; same freshness, no client polling |
| Biography fallback text | **Retain as content**: enter it in Homepage and About in the admin panel, not in code |
| Office access off the public site | **Already the case** (no admin link in the public navigation) |
| Hero video pause button removal | **Do not adopt** (accessibility) |
| Single owner and MFA | **Adapt in our model**: start with one `super_admin`, enforce `aal2` for every staff sign-in; keep roles for later |
| Separate admin subdomain | **Decide** (D3). It can be a host rule on the same app later. |
| `admin/` app and `backend/schema.sql`, `admin.sql` | **Keep in the repository unchanged** until Rasswanth confirms parity. **Do not run either SQL file on the live project.** Retire them after the content migration. |
| `classify-queue.cjs`, `import-media.cjs` (CLIP sorting) | **Keep**; later point them at `media` (`category`, `approval_status`) instead of `records` |
| `.vercelignore` | **Retain** |

## 8. Missing functionality (integrated app)

1. Album category or section (Works, Inaugurations, Public Meetings) and a "curated" flag. `albums` has neither; `media.category` exists. Needs a new migration.
2. Per-photo location (`location_en`, `location_kn` on `media`) and its admin field. Needs a new migration.
3. Photo strip, section galleries and captions on the public site.
4. MFA (`aal2`) required for staff.
5. Citizen SMS or WhatsApp notice when a complaint is resolved (old `OFFICE_MESSAGE_WEBHOOK`).
6. A one-way content migration: `records` (images, albums, posts, projects, news, profile, settings, books, departments) and Cloudinary `office/<id>` assets into our tables and Storage. It needs a dry run first; Rasswanth's current content and photographs live there, not in git.
7. Phone and desktop content preview in the editor (Rasswanth's A01–A04).
8. Rasswanth's old `test*.cjs` browser tests target the retired routes and need porting or retiring (U-03).

## 9. Execution order

1. **Decisions** (owner with Rasswanth):
   - D1: data model; the recommendation is the normalized schema.
   - D2: admin model; the recommendation is roles, starting with one MFA-protected super admin.
   - D3: one app or an admin subdomain.
   - D4 (U-03): old scripts and tests.
2. **Merge (approval needed).** From `e6142a2`, create `integration/merge-main` and run `git merge --no-ff origin/main`. Resolve as in section 6, keeping `admin/` and `backend/` unchanged. Run all checks, then commit locally.
3. **Port the UI** (frontend) items from section 7 into `components/site/*`, then run the browser check.
4. **Schema** (backend): a new migration for album section and curated flag, and media location. Update `complete_schema.sql`, `verification.sql`, `types/database.ts` and `inspect_live.sql`, and run `verify:migrations`.
5. **MFA** for staff sign-in, and the resolution notice.
6. **Content migration script**: dry run locally on a copy of the exported `records` data, then a run by the owner on the live project after approval.
7. **Live setup** per `docs/database/live-testing.md`. Do not run `backend/schema.sql` or `admin.sql` there.
8. **Retire** `admin/`, the old `test*.cjs` and the `records` tables once Rasswanth confirms parity.
9. **Push** `integration/merge-main` and open a pull request into `main`, after approval.
