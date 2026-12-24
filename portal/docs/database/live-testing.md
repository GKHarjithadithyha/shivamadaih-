# Testing against the real Supabase project

Project `tohzrgilkuztwgdrplvk`. This page is for a person with access to the Supabase dashboard and the Twilio console. Every step that changes the live project is marked **(changes live)**. Do the steps in order.

Do not run `schema.sql` or `complete_schema.sql` on this project: it already has tables, and both files would fail or duplicate objects.

This page was written before the guest release. In that release `CITIZEN_OTP_REQUIRED=false`, so skip section 2 and the SMS steps in section 7. A test complaint is permanent: submit one on this project only after the project owner has approved it. The current state is in `../handover/05-DATABASE-AND-SUPABASE.md`.

## 1. Environment file

1. Copy `.env.example` to `portal/.env.local` and fill it in yourself. Do not paste secrets into chat, tickets or commits.
2. Run `npm run check:env`. It prints each variable's name and status, never a value, and exits with code 1 while anything needs attention.
3. `SUPABASE_DB_SSL_ROOT_CERT` must point at a file: download the CA certificate from **Database Settings → SSL Configuration** (for example to `certs/supabase-ca.crt`; `*.crt` files are git-ignored).

The app picks the SMS provider at start-up: Twilio Verify when all three `TWILIO_*` values are valid, otherwise the webhook when both `SMS_WEBHOOK_*` values are set, otherwise none (tracking then answers 503 "not configured").

## 2. Twilio Verify

1. Twilio console → **Verify → Services → Create new**. Code length **6**. Channel **SMS**.
2. Put the Account SID (`AC…`), the auth token and the service SID (`VA…`) in `.env.local` and on the hosting platform.
3. A Twilio trial account sends only to numbers verified in the console. Verify the test phone there first.
4. For Indian numbers, confirm in the Twilio console that the Verify service can send to India (DLT rules apply).

Twilio sends and checks the code. The database still enforces a 5-minute expiry, 5 attempts per code, single use and the 15-minute tracking session. Phone numbers are sent as `+91` followed by the 10-digit number. Logs never contain the phone number, the code or the token.

## 3. Find what the database is missing (read-only)

1. Dashboard → **SQL Editor → New query**. Paste the whole of `supabase/inspect_live.sql` and run it. It is one `SELECT`: it changes nothing and returns no personal data.
2. Read the `status` column. `missing` rows in the `migration` section list the migrations to apply, in order. The last row names the first missing one.
3. `extra` rows are objects no migration here created (for example tables from the earlier prototype). Leave them alone; they do not block the app.

If `inspect_live.sql` is stale (after a new migration), regenerate it locally with `npm run verify:migrations -- --write-inspection`.

## 4. Apply the missing migrations **(changes live)**

For each missing file in `supabase/migrations/`, oldest first:

1. Open a new SQL Editor query.
2. Type `begin;`, paste the whole file, then type `commit;`, so a failure leaves nothing half-applied.
3. Run it. Stop at the first error and keep the error text.

Then run `inspect_live.sql` again. Every `migration` row must be `ok`.

Optional, so that `npx supabase migration list` agrees: `npx supabase migration repair --status applied <version> …` with the versions you applied. It writes only to the migration history table.

All migrations have been checked locally with `npm run verify:migrations`: each applies in order on PostgreSQL 17, `supabase/verification.sql` passes, and `complete_schema.sql` builds the same database.

## 5. Storage **(changes live)**

1. `npm run setup:storage` (dry run). It lists missing buckets and exits with code 1 while any are missing.
2. `npm run setup:storage -- --apply` creates 4 public and 3 private buckets.
3. Run `inspect_live.sql` again: every `bucket` row must be `ok`. `complaint-evidence` and `resolution-evidence` must be private.

## 6. Authentication settings **(changes live)**

1. **Authentication → Sign In / Providers:** turn off new user sign-ups.
2. **Authentication → URL Configuration → Redirect URLs:** add `<APP_URL>/admin/auth/callback`.
3. Create the first super admin as described in `setup-instructions.md`.

These settings are not visible to SQL, so `inspect_live.sql` cannot check them.

## 7. Smoke test

1. `npm run verify:supabase` must report no FAIL.
2. `npm run build`, then `npm start`.
3. Public site: home page in English and Kannada, then submit a test complaint and keep the reference number.
4. Tracking: enter the reference and the phone, receive the SMS, enter the code, see the complaint. A wrong code five times must lock the code.
5. Admin: sign in as the super admin, open the complaint, change its status, add a remark. Then confirm the citizen view shows the public remark only.
6. Sign in as a complaint officer and confirm that a case assigned to another officer is not visible.

Note the test complaint's reference and close it from the admin panel afterwards.

## Do not

- Regenerate `types/database.ts` with `supabase gen types`: the current file has hand corrections and helpers the generator drops.
- Disable SSL verification or weaken any RLS policy to make a step pass.
