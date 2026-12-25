# GOV-WEB

Kannada and English public service portal for R. Shivamadaiah. The Next.js app lives in [portal](portal). Set the hosting project's root directory to `portal`. The staff panel can also be deployed on its own, with `admin-portal` as the root directory: see [admin-portal](admin-portal/README.md).

**Taking over this project? Start with [portal/HANDOVER.md](portal/HANDOVER.md).** For local setup follow [the current setup guide](portal/docs/handover/03-LOCAL-SETUP.md). The steps below belong to the earlier prototype and are kept for reference only: the app no longer reads `LOCAL_ONLY`, `SITE_URL`, `SESSION_SECRET` or `LOCAL_PASSWORD`.

The earlier prototype's `admin/` and `backend/` folders were removed; Git history has them. Never run their `schema.sql` or `admin.sql` on the Supabase project.

## Local setup (earlier prototype)

1. Open `portal` and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set `LOCAL_ONLY=1`, `SITE_URL=http://127.0.0.1:3000`, and separate random values for `SESSION_SECRET` and `LOCAL_PASSWORD`. For role tests also set `LOCAL_EDITOR_PASSWORD` and `LOCAL_OFFICER_PASSWORD`.
3. Run `npm run build` and `npm start`. Visit http://127.0.0.1:3000.

See the [portal guide](portal/README.md) for the publishing workflow, Supabase schema and messaging configuration. Preview verification codes are for testing only.

## Private media workflow

The Windows Python tools run from this directory. Follow [the classifier instructions](Readme.txt) for the model files. Provide your own local images. The original archive, private gallery, manuscript, case records, credentials, model weights and test screenshots are excluded. The local portfolio starts without private content. End-to-end tests that use the curated album and CLIP require the matching local fixtures and model setup.
