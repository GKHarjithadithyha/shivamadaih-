# Setup

## Test locally (no Docker needed)

`npm test` applies the schema to an in-process PostgreSQL 17 (PGlite) with a minimal Supabase stub and runs `tests/integration/schema.test.ts`.

## Deploy to Supabase

For a new, empty project follow `deployment-checklist.md`. The existing project already has its schema: read `../handover/05-DATABASE-AND-SUPABASE.md` before any database change.

### If the database was deployed before Phase 03

Run these two files in the SQL Editor, in this order. They add functions and two private tables, and change no data. Do not run `complete_schema.sql` again.

1. `supabase/migrations/20261223000800_save_post.sql`: the admin panel cannot save posts without it.
2. `supabase/migrations/20261224000100_public_complaints.sql`: the public complaint form and tracking answer "503" without it.

## Citizen tracking by SMS

This part is switched off in the current release (`CITIZEN_OTP_REQUIRED=false`). See `../handover/16-OTP-FUTURE-INTEGRATION.md`.

Citizens confirm their mobile number with a code before they see a complaint. Two providers are supported. Set the values in `.env.local` and on the hosting platform.

**Twilio Verify (preferred, used when all three are valid):** `TWILIO_ACCOUNT_SID` (`AC…`), `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` (`VA…`). Twilio sends and checks the code; the database still enforces expiry, attempts and single use. See `live-testing.md`.

**Webhook (fallback):**

- `SMS_WEBHOOK_URL`: an `https://` address. It receives `POST {"phone", "type": "otp", "code", "expiresInMinutes"}`.
- `SMS_WEBHOOK_TOKEN`: sent as `Authorization: Bearer <token>`.

In India the provider also needs a registered DLT template. Until one provider is configured, complaints can be submitted but tracking answers "503". `npm run check:env` reports which provider is active.

Rate limits and codes are hashed with the Supabase secret key. Changing that key ends open tracking sessions and restarts the limits.

## Admin panel settings in Supabase

- **Authentication → URL Configuration → Redirect URLs:** add `<APP_URL>/admin/auth/callback`, for example `http://localhost:3000/admin/auth/callback`. Password recovery needs it.
- **Authentication → Sign In / Providers:** turn off new user sign-ups.
- Storage buckets: `npm run setup:storage -- --apply`.

## Create the first super admin

1. **Authentication → Users → Add user.**
2. Run in the SQL Editor, replacing the email and name:

```sql
insert into public.profiles (id, full_name, email)
select id, 'Full Name', email from auth.users where email = 'admin@example.org';

insert into public.user_roles (user_id, role_id)
select p.id, r.id from public.profiles p, public.roles r
where p.email = 'admin@example.org' and r.name = 'super_admin';
```

Creating an auth account alone grants nothing. Disable public sign-up if only staff should have accounts.

## Types

After applying, replace the provisional types:

```sh
npx supabase gen types typescript --linked > types/database.ts
```

The generated file does not include the `TableName` and `Row` helpers at the end of the current one.
