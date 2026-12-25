# MLA constituency portal

## Integrated application (read this first)

The developer handover starts at [HANDOVER.md](HANDOVER.md). The complete guides are in [docs/handover](docs/handover/01-START-HERE.md). Where this file and the handover guides differ, follow the handover guides.

This app now uses Supabase Auth, the migrations in `supabase/migrations/` and Row Level Security. The staff panel is at `/admin` (sign in at `/admin/login`). The public site reads its content from Supabase.

These parts of the sections below are superseded. Do not follow them:

- `schema.sql`, `office_roles` and the `records` table. Do not run `schema.sql` against any Supabase project. Apply `supabase/migrations/` in order instead, as `docs/database/setup-instructions.md` describes.
- The local office password, `LOCAL_PASSWORD`, `SESSION_SECRET` and the `abc`, `def` and `ace` test accounts. Staff accounts are Supabase Auth users with the roles `super_admin`, `content_editor` and `complaint_officer`.
- Cloudinary. Media is stored in Supabase Storage.
- `npm test` now runs the Vitest suite. The earlier browser scripts run with `npm run test:legacy` and target the earlier interface.

Environment variable names are listed in `.env.example`. The database guides are in `docs/database/`.

## Bundled gallery photographs

`public/gallery/` holds 30 approved photographs in three albums (development works, inaugurations, public meetings). Each one has a `-sm.webp` thumbnail. `public/gallery/manifest.json` lists the albums, the photo order, each photo's size and the photo locations in English and Kannada.

The public site shows these photographs directly from `public/`: on the home page, on `/works`, `/inaugurations` and `/meetings`, and on `/gallery`. They need no database record. The admin panel cannot edit, hide or delete them; change `manifest.json` and deploy again. Content published in the admin panel appears beside them without a new deployment. Publishing an album created by `npm run import:gallery` does not show a bundled photograph twice (`modules/site/merge.ts`).

Files in `public/` can be downloaded by anyone. Never copy private records, raw originals or GPS metadata into this folder. Removing a file later does not remove it from Git history.

`node test-gallery.cjs` checks the bundled photographs in Google Chrome against a running server (`GALLERY_TEST_URL`, default `http://127.0.0.1:3000`). It counts albums and photos, so it passes only while the admin panel has no published albums or portfolio entries. `test-design.cjs` and `test.cjs` target the earlier interface.

> **Everything below describes the earlier version of the portal and its private photo tools.** It is kept for reference only. Do not follow its setup, database or hosting steps, and do not run `schema.sql`.

## PRD implementation

Open [the design handoff](Design-handoff.html) locally while the server runs. It links the 31 named screens to the working prototype. The editable source is TypeScript, JSX and CSS. The Kannada manuscript draft is ../Kannada-manuscript.md and must remain outside any deployment.

Use / for English and /kn for Kannada. Previous Tamil routes redirect to the equivalent English page. The staff console uses English with both editorial languages. The homepage hides the publication section until a PDF is approved. The book route explains the empty state.

Run npm test for the current role, language, screen size, media and complaint tests. Run node test-book.cjs only in a fresh preview without prior book records. It uses a disposable PDF. Older test-design.cjs and test.cjs target the earlier interface. Do not run them against this version.

### Staff and permissions

Use the admin password for the complete local dashboard. LOCAL_EDITOR_PASSWORD and LOCAL_OFFICER_PASSWORD in .env.local enable restricted test accounts def and ace. The admin is abc. Never reuse these passwords in production. Staff with editor+officer rights can access both modules but still only assigned cases. /admin is the single entrance. Use the Office menu on phones. Content editors can upload and choose approved media. Admins review images, manage permissions and publish approved resolution stories.

In Portfolio choose a collection before creating a post. Choose one or more approved photographs. The first photo is the cover. Supply both titles, both descriptions and at least one shared tag to publish. Drafts may omit these fields. Blank lines separate paragraphs, a dash starts a list item and double asterisks mark emphasis. Mark as Completed updates the same upcoming record. Images can be retired when no references remain. Retirement preserves the original files and is not physical erasure.

For local preview only, PREVIEW_BATCH=1 displays the existing curated draft on the homepage and classified drafts in Gallery. Set it to 0 and restart for published-only review. The hosted build does not load local files. Approval is a separate decision from selecting a category.

### Complaint verification

Use sample data only in local preview. The local one-time code is deliberately shown on screen. This does not prove phone ownership. In production a server-side HTTPS provider must implement OFFICE_MESSAGE_WEBHOOK and MESSAGE_TOKEN. The server posts a JSON object with phone and type. For otp it includes code and expiresInMinutes. For resolved it includes channels and link. Authenticate with the bearer token and configure both providers independently. No third-party messages were sent in testing. Only recorded office updates appear on the timeline. No department connection is assumed.

Run schema.sql in Supabase before testing a hosted environment. It adds a private publications bucket, office roles, and new record types. Configure permitted /admin auth redirects. Hosted role invitations, password reset, storage and notification delivery require integration tests. Before launch review case retention, OTP throttling and cleanup, concurrency, malware scanning, backups, editorial and data permissions, office information and consent. Do not handle real complaints with the preview.

## Local preview

Run from this directory using PowerShell and Node 22.13+ or newer LTS. The existing installation already has a local environment file and the production build.

    npm ci
    npm run build
    npm start

Open http://127.0.0.1:3000, /kn and /admin. Use exactly that host for form submissions. The local office password is the LOCAL_PASSWORD entry in .env.local. Keep that file private. There is no default production credential. For a new preview installation copy .env.example to .env.local, set LOCAL_ONLY=1 and SITE_URL=http://127.0.0.1:3000, and generate different random secrets for LOCAL_PASSWORD and SESSION_SECRET with the following command twice.

    node -p "require('crypto').randomBytes(32).toString('hex')"

Run npm test against the local production server with Google Chrome installed. Tests briefly create and then remove isolated fixture records and use the landscape illustration for gallery tests. Avoid simultaneous editing during tests. Desktop and mobile screenshots are in .local. Use npm run dev for development after stopping the production server.

Local mode binds to loopback. It stores test tickets, edits and audit entries in .local and reads ../private-media/gallery.json with local edits taking precedence. This mode is for sample data only. No office receives a preview submission. Do not expose it via tunnelling. Back up local edits separately. Keep the parent directory private. Set the Vercel root to portal only.

## Photo workflow

The existing Windows Python environment, models, original files and classifier are one directory above this app. See ../Readme.txt for model locations. From the parent folder run these commands, waiting for the pilot to finish before starting the full batch.

    .\.venv\Scripts\python.exe prepare.py --pilot
    .\.venv\Scripts\python.exe prepare.py
    .\.venv\Scripts\python.exe review.py --verify

If rebuilding the environment use Python 3.12, python -m venv .venv and .\.venv\Scripts\python.exe -m pip install -r requirements.txt. Input is the top level of images if present, otherwise the parent folder. File signatures resolve the mislabeled MOV files in this collection. Do not replace inputs under existing names. Use a new working directory for an unrelated collection.

CLIP ViT-B/32 ranks text prompts for each 8-image CPU batch. The CSV includes raw best match and a relative score, not a calibrated probability. Scores below 0.60 go to review. Classified preserves source bytes and existing folder corrections. Before import use Review.cmd to correct the folder copies. Rerun prepare.py to rebuild suggestions. The pilot uses separate Pilot and pilot.json outputs.

The private index uses SHA-256 for exact duplicates and 256-bit difference hashes with Hamming distance up to 24 for visual matches. These are suggestions. No originals are removed. Groups share a category and use a 30-minute EXIF window plus visual similarity, with a tighter visual threshold for missing timestamps. Singleton drafts are expected. EXIF is unverified and never automatically becomes an event date. Public WebP derivatives are served through an access check. No original files belong under public.

## Office workflow

1. Sign in, open Images and filter by name, category, pending, near or exact. Review the content and consent, correct its category, select Approve and save. Needs Review cannot be approved. Portal edits are stored separately from the Python CSV.
2. Open Albums. Edit a draft or create one. Remove unrelated images, select approved photos, choose a cover and enter only verified details. Tick Approve and publish and save. Clear that box to unpublish. Public entries display only approved eligible photos. Album dates and locations remain blank unless entered.
3. Under Profile enter verified English, Kannada and Tamil details, official contact information, statistics, location for the embedded map and an approved portrait. Saving publishes profile fields. Without these inputs the site uses neutral text, placeholders and the supplied background-removed portrait. Under Projects and News save drafts or publish verified entries. Upload photos in Images first. Web uploads are limited to 4 MB each and server codec support. Use Python for HEIC originals and larger files.
4. Tickets includes contact requests. Assign with a valid office user UUID (abc in preview), add private notes and update status. Treat the JSON export as sensitive. Officers see only assigned cases. A matching registered mobile and verified code are required for status access.

## Hosted setup after authorization

- Create a Supabase project, run schema.sql, disable open signups, provision office users with Supabase Auth, and insert their UUIDs and admin, editor, officer or editor+officer roles into office_roles via a trusted SQL console. RLS denies direct browser table access. Only the server uses the service role. Review access and retention policies, audit requirements, backups, MFA, abuse monitoring and legal notices before using real citizen data.
- Configure Cloudinary for authenticated assets and disable unsigned public uploads. Confirm private delivery, metadata stripping and access revocation with test images. Never place secrets in NEXT_PUBLIC variables. Use the server variables in .env.example, an HTTPS SITE_URL without trailing slash, a new strong SESSION_SECRET and no LOCAL_ONLY or LOCAL_PASSWORD. Use the Vercel Next.js preset and npm run build. Never deploy .local, .env.local, originals or the private-media directory.
- After explicit authorization only, store production variables privately in .env.hosted on the office workstation and run node --env-file=.env.hosted import-media.cjs --private-import. This imports unapproved seed records and authenticated WebPs, skips existing records, and does not migrate preview decisions, complaints or content.
- Local dashboard uploads invoke Python directly. Hosted uploads enter review first. Run node --env-file=.env.hosted classify-queue.cjs from this directory on a trusted Windows workstation with the parent Python setup and private-media directory. Schedule it with Windows Task Scheduler for automatic processing. This is not a Vercel function.
- Test each role, request limits, attachment privacy, status lookup, album withdrawal, mobile navigation and all three languages against staging before release. Cloud connections and deployment have not been tested. The current collection uses client-side filtering and 12-album display increments with lazy image requests. The server reads database records in 500-row batches. Move search and pagination to indexed queries before scaling to a large archive.

Run node test-design.cjs for English and Kannada screenshots at widths from 320 to 1440 pixels. The default hero assets are public/mla-480.webp and public/mla-963.webp. Selecting a different approved portrait in Profile overrides the default photo.

