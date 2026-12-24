# Phase 12B: UI and content integration of Rasswanth's latest commit

Date: 2026-12-24. Branch `integration/merge-main` in the integration clone. Nothing was pushed or deployed. The live Supabase project was not changed, and no SMS was sent.

Evidence labels used below:

- **Simulated**: a production build (`next build --webpack`, then `next start`) running against the local stand-in. The stand-in is embedded PostgreSQL 17 with every migration and RLS policy, PostgREST, and simulated Auth and Storage. All data was synthetic (`QA_TEST_`) or the bundled gallery.
- **Automated**: unit and integration tests.

## 1. Latest commit

| Field | Value |
|---|---|
| Commit | `2c9066333035044bffe0549b3dc44cc175650860` |
| Author | rasswanth33-lab |
| Date | 2026-12-24 18:39 +05:30 |
| Message | Bundle 30 approved gallery photos and captions for standalone public builds |
| Files | 66: 62 added, 4 modified, 0 deleted |
| Added | 60 WebP files in `portal/public/gallery/` (30 photos, each in full size and `-sm`), `portal/public/gallery/index.json`, `portal/test-gallery.cjs` |
| Modified | `portal/.gitignore`, `portal/README.md`, `portal/app/widgets.tsx`, `portal/lib/db.ts` |

In his version, `widgets.tsx` maps a gallery id to `/gallery/<id>.webp`. When `SUPABASE_URL` is not set, `lib/db.ts` reads the photos and albums from `index.json`. Both files belong to the reference architecture (`records` table, Cloudinary), which this application replaced.

## 2. Merge details

- **Checkpoint before merging:**
  - branch `backup/pre-phase12b` at `29a1f69`;
  - ref `refs/backup/phase12-wip` (`aa90cba`), a stash-style snapshot of the uncommitted Phase 12 work;
  - a patch and copies of the untracked files, outside the repository.
- **Merge:** a true merge (no rebase). Merge commit `af4c358` has parents `29a1f69` (ours) and `2c90663` (his). It is local only.
- **Conflicts**, each resolved on its own:

| File | Resolution |
|---|---|
| `app/widgets.tsx`, `lib/db.ts` | Kept deleted. Our application replaced them, and they read the legacy `records` data and Cloudinary. His gallery logic in them was not restored. |
| `.gitignore` | Both sides kept: our ignores (keys, certificates, coverage, Supabase temp folders) and his gallery allow-list. |
| `README.md` | Our "Integrated application" section kept. His gallery-only preview section was replaced with a short "Bundled gallery photographs" note: the site does not read these files; they are imported into Supabase. |
| `eslint.config.mjs` | `test-gallery.cjs` added to the existing ignore list of unchanged reference scripts. It targets the old interface and uses `require()`. |

- **Not restored:** the retired `/api` routes, the `records` architecture, `office_roles`, `rate_limits`, and the Cloudinary dependency. His `admin/` and `backend/` folders stay in the tree for inspection. No legacy SQL was run.
- **Phase 12 work:** the uncommitted Phase 12 changes were left unstaged and intact through the merge.

## 3. UI improvements

His public UI changes from `45dcc55` had never been ported. The earlier merge (`29a1f69`) resolved those files as deleted on our side. They are now ported into our components and fed from the CMS.

| Improvement | Status | Where |
|---|---|---|
| Album photo strips per section: auto-scroll, previous and next buttons, pause on hover, touch or focus, still for reduced motion | Ported | `PhotoStrip` in `components/site/gallery.tsx`. Shown on the home page and on Completed works, Functions and inaugurations, and Public meetings. |
| Place caption (map pin) on strip photos, album overview tiles and the photo viewer | Ported | `Place` in `components/site/gallery.tsx` |
| Strip and caption styles: 44 px controls, focus ring, mobile widths of 40% and 82% | Ported | `components/site/prd.css` |
| Auto-refresh: the open page picks up newly published content every 60 s, and when the tab becomes visible again | Ported | `components/site/portal.tsx` (`router.refresh()`; what the visitor typed is kept) |
| Footer phone and e-mail as `tel:` and `mailto:` links | Ported | `components/site/portal.tsx` |
| Hard-coded biography fallback | **Not ported** | It would put fixed text on the site. The text is listed in section 6 for the owner to verify and enter in the CMS. |
| Admin link removed from the public header and footer | **Not ported** | The office uses this link today. Removing it is a decision for the owner. |
| Complaints section loaded on demand | Not ported | Optional performance change; ours loads with the page. |

**Admin additions**, so the new UI is fully editable:

- **Albums:** a "Show as a photo strip in" choice (Photo albums only, Development works, Inaugurations, Public meetings).
- **Media library:** a "Place" field in English and Kannada beside the existing description. The button is now "Save details".

**Data:** migration `20261226000300_album_category_photo_location.sql` adds:

- `albums.category`;
- `media.location_en` and `media.location_kn`, at most 300 characters each;
- anonymous read grants for these columns;
- `save_album` with a `p_category` argument (the old signature is dropped, so only one function remains).

`complete_schema.sql`, `verification.sql` (check 17), `inspect_live.sql` and `types/database.ts` were updated to match.

## 4. Preserved functionality

- Supabase remains the only source of public content. The bundled files in `public/gallery/` are not read by any page.
- Unchanged:
  - authentication;
  - RLS;
  - the complaint workflow and SMS code (Phase 12);
  - the storage buckets and their privacy;
  - the `/api/v1` contracts;
  - the single Super Admin role.
- No route, table, policy or bucket was removed.
- A draft album and its photos are not readable anonymously (G2 below). Public media reads still need an approved photo attached to published content.
- English and Kannada routing (`/…` and `/kn/…`) is unchanged.
- The default-language redirect from `/` to `/kn` still works: the local stand-in's settings choose Kannada.

## 5. Photo inventory

All 30 photos come from `public/gallery/index.json`. Facts measured on the files:

- WebP, longest side 1536 px; these are processed copies, not camera originals;
- no EXIF, GPS, XMP or IPTC data;
- each has a `-sm` thumbnail.

The manifest marks all 30 as `approved: true`. It gives no captions, dates or event names. "Approved" here is Rasswanth's curation, not the owner's publication approval.

Status for every row: **Imported on the local stand-in only. Not in live Storage. Not published.**

| ID | Category | Event | Location | Language | Image |
|---|---|---|---|---|---|
| work-01 | Development work | Not recorded | Near K.L. Interior / ಕೆ.ಎಲ್. ಇಂಟೀರಿಯರ್ ಬಳಿ | EN, KN | `public/gallery/work-01.webp`, 1152×1536 |
| work-02 | Development work | Not recorded | Not recorded | none | `work-02.webp`, 1152×1536 |
| work-03 | Development work | Not recorded | Not recorded | none | `work-03.webp`, 1536×1152 |
| work-04 | Development work | Not recorded | Not recorded | none | `work-04.webp`, 1152×1536 |
| work-05 | Development work | Not recorded | Bengaluru area, Karnataka / ಬೆಂಗಳೂರು ಪ್ರದೇಶ, ಕರ್ನಾಟಕ | EN, KN | `work-05.webp`, 1536×1152 |
| work-06 | Development work | Not recorded | Not recorded | none | `work-06.webp`, 1536×1152 |
| work-07 | Development work | Not recorded | Not recorded | none | `work-07.webp`, 1536×1152 |
| work-08 | Development work | Not recorded | Not recorded | none | `work-08.webp`, 1152×1536 |
| work-09 | Development work | Not recorded | Not recorded | none | `work-09.webp`, 1536×1536 |
| work-10 | Development work | Not recorded | Not recorded | none | `work-10.webp`, 1536×1536 |
| inauguration-01 | Function / inauguration | Not recorded | Bengaluru area, Karnataka / ಬೆಂಗಳೂರು ಪ್ರದೇಶ, ಕರ್ನಾಟಕ | EN, KN | `inauguration-01.webp`, 1152×1536 |
| inauguration-02 | Function / inauguration | Not recorded | Bengaluru area, Karnataka / ಬೆಂಗಳೂರು ಪ್ರದೇಶ, ಕರ್ನಾಟಕ | EN, KN | `inauguration-02.webp`, 1536×1152 |
| inauguration-03 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-03.webp`, 1536×1152 |
| inauguration-04 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-04.webp`, 1536×687 |
| inauguration-05 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-05.webp`, 1536×1023 |
| inauguration-06 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-06.webp`, 1536×687 |
| inauguration-07 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-07.webp`, 1536×1536 |
| inauguration-08 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-08.webp`, 1536×1536 |
| inauguration-09 | Function / inauguration | Not recorded | Bengaluru area, Karnataka / ಬೆಂಗಳೂರು ಪ್ರದೇಶ, ಕರ್ನಾಟಕ | EN, KN | `inauguration-09.webp`, 1536×1152 |
| inauguration-10 | Function / inauguration | Not recorded | Not recorded | none | `inauguration-10.webp`, 1536×1536 |
| meeting-01 … meeting-10 | Public meeting | Not recorded | Not recorded | none | `meeting-01.webp` … `meeting-10.webp`, each 1536×1152 |

**Albums in the manifest**, each with 10 photos in the order above:

- `gallery-work`: Development Works / ಅಭಿವೃದ್ಧಿ ಕಾರ್ಯಗಳು;
- `gallery-inauguration`: Inaugurations / ಉದ್ಘಾಟನೆಗಳು;
- `gallery-meeting`: Public Meetings / ಜನಸಭೆಗಳು.

### Import process (prepared, not run against live)

`npm run import:gallery` (`scripts/import-gallery.ts`; the pure planner is in `scripts/gallery-plan.ts`).

**Mapping:**

- each file goes to bucket `public-portfolio` at `gallery/<id>.webp`, byte for byte (the original is preserved);
- category: Work → `development_work`, Inauguration → `function_inauguration`, Public Meeting → `public_meeting`;
- place → `location_en`, `location_kn`;
- approval → `approved` only when the manifest says `approved: true`, otherwise `pending`;
- descriptions are left empty, because none exist.

**Albums:** each is created as a **draft** with:

- its category;
- the English and Kannada titles;
- its photos in order;
- the first photo as cover.

**Safety:**

- **Dry run by default.**
- With `--apply`, the script writes only to a local Supabase unless `--confirm-project <ref>` names the hosted project.
- It never overwrites a file or a record and never publishes. It never prints a key.
- If the env file is given, its values win over shell variables.

**Idempotent:**

- it reuses a record with the same SHA-256;
- it finishes a half-done photo whose bytes are already stored;
- it leaves an existing album alone;
- record and album IDs are stable UUIDs.

**Refusals:** the script refuses, and imports nothing, if:

- a file is missing;
- a file carries EXIF, XMP or IPTC data;
- the category is unknown;
- a different file or record already uses the path;
- migration `20261226000300` is missing.

**Results:**

| Run | Result |
|---|---|
| Dry run on the stand-in | Plan: 30 uploads, 3 draft albums |
| `--apply` on the stand-in | 30 files, 30 records (5 with a place), 3 draft albums, 30 album links, covers set |
| `--apply` again | All 30 reused, 3 albums kept, nothing written |
| `--apply` against a synthetic hosted URL without confirmation | Refused before any network call |

## 6. Text inventory

| Text | Source | Languages | Status |
|---|---|---|---|
| Album titles (3) | `index.json` | EN, KN | Imported into the draft albums on the stand-in |
| Places (2 distinct, on 5 photos) | `index.json` | EN, KN | Imported into `media.location_*` on the stand-in |
| Biography: "Shri R. Shivamadaiah is a former Zilla Panchayat Member of Bengaluru Urban district and a political figure associated with the Yeshwanthpur Assembly constituency in Karnataka." plus a Kannada version | Hard-coded in his `app/public-sections.tsx` | EN, KN | **Not imported.** The owner must verify it. Staff can then enter it under Admin > Homepage > Profile. |
| Photo descriptions, event names, event dates | none | none | Missing |
| Kannada manuscript (`../Kannada-manuscript.md` in his README) | Private, not in git | n/a | Not available |
| `private-media/gallery.json`, `Classified/report.csv` (used by his `verify_media.py`) | Rasswanth's machine only | n/a | Not available |

## 7. CMS results

Every section below loads from Supabase and is edited in the admin panel. "Persists" means the value was still there after a full page reload. "Public" means it showed only after saving, or after publishing where there is a draft state.

| Section | Edit and save | Persists | Public | EN | KN | Evidence |
|---|---|---|---|---|---|---|
| Homepage banner | Pass | Pass | Pass | Pass | Pass (mobile) | H3, Simulated |
| Profile (About) | Pass | Pass | Pass | Pass | Pass (mobile) | H4, Simulated |
| Contact and website details (address, hours, phone, e-mail, default language) | Pass | Pass | Pass; footer `tel:` and `mailto:` links work | Pass | Pass (mobile, no sideways scroll) | H2, Simulated |
| Constituency profile | Pass | Pass | Hidden until marked public, then shown | Pass | Pass | H5, Simulated |
| Notices (News) | Pass | Pass | The draft stays hidden; shown once published | Pass | Pass | H6, Simulated |
| Publications | Pass | Pass | Publish is blocked until a PDF is uploaded, then shown | Pass | Pass | H7, Simulated |
| Albums and events: category, publish, unpublish, recategorise | Pass | Pass | Pass (strip on the home page and in its section; gallery filter) | Pass | Pass | G3, G8, G9, G10, Simulated |
| Photographs | Imported (section 5) | Pass | Draft albums stay private; published ones show their photos | Pass | Pass | G2, G5, G7, Simulated |
| Photo places | Pass | Pass | Pass (strip, tiles, viewer) | Pass | Pass | G4, G5, G6, Simulated |
| Photo descriptions (alt text) | Same form and action as places | Not tested separately | Used as image alt text | n/a | n/a | Phase 12 |
| Completed and upcoming projects (portfolio) | Pass | Pass | Pass | Pass | Pass | Phase 12 journeys; not repeated |

Completed and upcoming projects were not repeated because their code did not change. One rule is new: a section page that has album strips but no posts hides the empty project list. That rule was verified on Completed works. A page with both strips and posts was not checked in the browser.

Auto-refresh (G10): an open public page dropped an unpublished album on its next refresh, without reloading the page.

## 8. EN/KN verification

| Check | Result |
|---|---|
| Kannada places and album titles on `/kn/works` | Pass |
| The language switch on `/works` changes the address to `/kn/works` and swaps the captions without a reload | Pass |
| Kannada text in each CMS section on `/kn/…` (mobile, 390 px) | Pass (H2 to H7) |
| No sideways scrolling on `/works`, `/kn/works`, `/kn/contact` or `/kn` (mobile) | Pass |
| Status codes: `/`, `/kn`, `/works`, `/kn/works`, `/gallery`, `/kn/gallery` | 200 (`/` returns 307 to `/kn` because the stand-in's default language is Kannada; this is by design) |
| Status codes: `/nonexistent`, `/kn/nonexistent`, `/works/extra` | 404 |

Screenshots: `docs/reports/qa-evidence/p12b/` (`works-en-desktop.png`, `works-en-mobile.png`, `works-kn-mobile.png`).

## 9. Test results

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| `npm run lint` | 0 errors; 1 warning that was already there (`postcss.config.mjs`) |
| `npm test` | 140 of 140 pass in 18 files. New: 5 import-planner tests and 1 database test (album section saved, place readable only for a published album, unknown section refused). |
| `npm run verify:migrations` | All pass: every migration applies, `complete_schema.sql` builds the same database (882 objects), and `inspect_live.sql` is current |
| Production build (`next build --webpack`) | Pass, built for the stand-in |
| Browser checks: album strips, places, import privacy, EN/KN, mobile, status codes | 11 of 11 pass (G1 to G11) |
| Browser checks: CMS sections | 7 of 7 pass (H1 to H7), clean run on a fresh stand-in |
| `npm run test:concurrency` | Not run: the complaint workflow did not change |
| Build with the real env | Not repeated: no env-handling code changed since Phase 12, where it passed |

Failures found and fixed:

1. **`verify:migrations` crashed on verification check 16** (from Phase 12). The check had two statements in one section, so the verifier received no rows. Checks 16 and the new 17 are now one statement each.
2. **`inspect_live.sql` was stale** since migration `20261226000200`. It was regenerated with `--write-inspection`.
3. **Browser-test harness issues.** These were fixed in the test scripts; the app was not at fault:
   - a `null ?? "missing"` check;
   - a click before React had hydrated the target form;
   - notice text left over from an earlier run.
4. **Formatting.** Prettier was applied to the files I changed that were formatted before. `modules/media/actions.ts` and parts of `tests/integration/schema.test.ts` were already unformatted and were left alone.

## 10. Missing content requiring Rasswanth

1. Captions (descriptions) for the 30 photos, in English and Kannada.
2. The event name and date for each photo, or for groups of photos.
3. Places for the 25 photos that have none, and a precise place for the 4 marked only "Bengaluru area, Karnataka".
4. The private sources his tools refer to: `private-media/gallery.json`, `Classified/report.csv` and the Kannada manuscript. They are needed only if they hold captions or event details.
5. Camera originals, if the office wants full-resolution archives. The bundled files are 1536 px copies.
6. Confirmation, with the owner, of the biography text in section 6.
7. The owner-verification list in his `backend/PRD-review.md`:
   - designation;
   - office jurisdiction and contact details;
   - the approved logo and family portrait;
   - venue labels;
   - the department directory;
   - notification channels.

## 11. Production blockers

1. **Migrations not applied to live.** Apply `20261226000200_complaint_numbers_media.sql`, then `20261226000300_album_category_photo_location.sql`. This needs the owner's approval. Until then, the album section and photo places do not exist on live, and the import script refuses to run.
2. **Gallery import to live needs approval.**
   - Run a dry run against live first (it only reads).
   - Then run `--apply --confirm-project <live ref>`.
   - The albums arrive as drafts. Staff publish them in Admin > Albums.
   - Once uploaded, files in the public `public-portfolio` bucket can be opened by anyone who has their direct URL, even while the album is a draft.
3. **Bundled files are served by the site.** The files in `public/gallery/` are served at `/gallery/<id>.webp` by any deployment. The site does not link to them. Decide whether to keep them in git and in `public/`, or move them out before deployment.
4. **Captions, event names and dates are missing** (section 10). The photos can be published without them, but they would show without descriptions.
5. **The Phase 12 blockers still apply** (see `phase12-readiness-report.md`), including the Twilio and SMS configuration.
6. **Phase 12 readiness item 4 has changed.** Photo places are now shown publicly, by design. Complaint locations are still shown only in the admin panel.
7. **Git state.**
   - Commit `af4c358` (the merge) is local and not pushed.
   - The Phase 12 and Phase 12B changes are uncommitted.
   - The public header still links to the admin panel. Removing it is an owner decision (section 3).
