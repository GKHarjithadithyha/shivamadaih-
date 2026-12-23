# GOV-WEB

Kannada and English public service portal for R. Shivamadaiah. The Next.js app lives in [portal](portal). Set the hosting project's root directory to `portal`.

## Local setup

1. Open `portal` and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set `LOCAL_ONLY=1`, `SITE_URL=http://127.0.0.1:3000`, and separate random values for `SESSION_SECRET` and `LOCAL_PASSWORD`. For role tests also set `LOCAL_EDITOR_PASSWORD` and `LOCAL_OFFICER_PASSWORD`.
3. Run `npm run build` and `npm start`. Visit http://127.0.0.1:3000.

See the [portal guide](portal/README.md) for the publishing workflow, Supabase schema and messaging configuration. Preview verification codes are for testing only.

## Private media workflow

The Windows Python tools run from this directory. Follow [the classifier instructions](Readme.txt) for the model files. Provide your own local images. The original archive, private gallery, manuscript, case records, credentials, model weights and test screenshots are excluded. The local portfolio starts without private content. End-to-end tests that use the curated album and CLIP require the matching local fixtures and model setup.
