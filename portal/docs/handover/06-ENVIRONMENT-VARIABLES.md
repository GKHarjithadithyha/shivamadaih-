# Environment variables

The app needs **five** variables. The same five go on Vercel. Everything else is optional or belongs to command-line scripts.

Copy [the template](../../.env.example) to `.env.local` on your computer and fill it in privately. Git ignores that file. Restart the server after a change, and rebuild after changing a `NEXT_PUBLIC_` name, because those values are built into the browser code.

## Required

| Name                                   | Secret  | What it does                                                                                         | Where to find it                                                   |
| -------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | No      | Address of the Supabase project                                                                      | `https://<project-ref>.supabase.co`                                |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No      | Key for visitors and signed-in staff. RLS limits what it can read                                    | Supabase project settings, API keys. Starts with `sb_publishable_` |
| `SUPABASE_SECRET_KEY`                  | **Yes** | Server-only key that bypasses RLS. It also signs the private tracking links                          | Supabase project settings, API keys. Starts with `sb_secret_`      |
| `APP_URL`                              | No      | Address of the site, used in password reset and invitation emails, the sitemap and page information  | `http://localhost:3000` locally. No slash at the end               |
| `CITIZEN_OTP_REQUIRED`                 | No      | Exactly `false` accepts guest complaints. Any other value, or none, asks for a code and so needs SMS | Set `false` for this release                                       |

Changing `SUPABASE_SECRET_KEY` cancels every private tracking link that was sent out before. See [the effects](09-COMPLAINT-WORKFLOW.md#private-link).

## Separate admin portal

Only needed when the [admin portal](../../../admin-portal/README.md) is deployed on its own.

| Name               | Secret | Set on       | What it does                                                             |
| ------------------ | ------ | ------------ | ------------------------------------------------------------------------ |
| `ADMIN_PORTAL_URL` | No     | Public site  | `/office-access` forwards to this address. Empty keeps the local sign-in |
| `PUBLIC_SITE_URL`  | No     | Admin portal | Target of the "Public website" links in the panel. Empty means `/`       |

## Optional

Leave these empty for this release.

| Name                            | Secret  | What it does                                                              |
| ------------------------------- | ------- | ------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | No      | Older name for the publishable key. Used only when the new name is empty  |
| `SUPABASE_SERVICE_ROLE_KEY`     | **Yes** | Older name for the secret key. Used only when the new name is empty       |
| `TWILIO_ACCOUNT_SID`            | **Yes** | Twilio account, for the [later SMS release](16-OTP-FUTURE-INTEGRATION.md) |
| `TWILIO_AUTH_TOKEN`             | **Yes** | Twilio password                                                           |
| `TWILIO_VERIFY_SERVICE_SID`     | **Yes** | Twilio service that sends and checks codes                                |
| `TWILIO_MESSAGING_SERVICE_SID`  | **Yes** | Twilio service for status messages                                        |
| `SMS_WEBHOOK_URL`               | **Yes** | Address of another SMS provider, used when Twilio is not set              |
| `SMS_WEBHOOK_TOKEN`             | **Yes** | Password for that address                                                 |

## Command-line scripts only

The website never reads these. **Never put them on Vercel.**

| Name                            | Secret  | Used by                                                                              |
| ------------------------------- | ------- | ------------------------------------------------------------------------------------ |
| `DATABASE_URL`                  | **Yes** | `npm run verify:supabase` and other checks that connect straight to Postgres         |
| `SUPABASE_DB_SSL_ROOT_CERT`     | No      | Path to the Supabase CA certificate for that connection                              |
| `SUPABASE_PROJECT_REF`          | No      | `npm run setup:storage` and `npm run verify:supabase`, to confirm the target project |
| `EXPECTED_SUPABASE_PROJECT_REF` | No      | `npm run verify:supabase`, to stop if the wrong project is connected                 |
| `GALLERY_TEST_URL`              | No      | `test-gallery.cjs`                                                                   |

`SUPABASE_URL`, `CLOUDINARY_URL`, `LOCAL_ONLY`, `LOCAL_PASSWORD`, `LOCAL_EDITOR_PASSWORD`, `LOCAL_OFFICER_PASSWORD` and `SESSION_SECRET` belong to the earlier photo tooling. The checker only recognises their names. Leave them out.

Never set `NODE_ENV`. Next.js sets it, and a value in the file makes `next build` refuse to run.

## Check your file

`npm run check:env` prints names and a status, never a value. It also covers the database scripts, so it reports `DATABASE_URL` as a problem when only the app is configured. The app runs without it. Fix anything else the checker reports.

Do not run `node portal-setup.cjs clean`. It rewrites `.env.example` without its explanations.
