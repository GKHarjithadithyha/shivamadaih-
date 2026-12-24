# Release acceptance report (24 December 2026)

## Verdict: NOT READY FOR PRODUCTION

The code is complete for the guest release and passes its checks. The signed-in admin portal and one real complaint journey have not been tested on the hosted project.

The owner decided to hand the remaining tests to the next developer on a protected Vercel preview. See [the handover](../../HANDOVER.md).

OTP and SMS are deferred for this release and are not blockers.

## Readiness

| Area                                         | State                                                          |
| -------------------------------------------- | -------------------------------------------------------------- |
| Public website                               | Ready. Content still to be supplied                            |
| Admin portal                                 | NOT TESTED signed in                                           |
| CMS (create, edit, upload, publish, archive) | NOT TESTED signed in                                           |
| Guest complaint submission                   | Built; NOT TESTED live                                         |
| Private tracking link                        | Built; refusals pass live, opening a real complaint NOT TESTED |
| Database and API                             | Schema up to date; visitor access to private data refused      |
| Production build                             | PASS                                                           |

## Guest complaint mode

- On only when `CITIZEN_OTP_REQUIRED` is exactly `false`. Missing or any other value keeps mobile verification.
- No login, OTP or SMS. The mobile number is format-checked and marked "not verified" (audit log entry, shown on the admin complaint page).
- The receipt shows the complaint reference and a private tracking link: a signed 256-bit token in the address fragment. A reference number or mobile number alone opens nothing.
- OTP sign-in, "My complaints" and SMS tracking are hidden and their routes send nothing. The code stays for later use.
- Limits: 60 submissions an hour per address, 5 a day per mobile, the same complaint refused for 10 minutes, hidden spam field, upload checks.
- No database migration.

Known limits:

- Tracking links do not expire and cannot be revoked one by one. Changing `SUPABASE_SECRET_KEY` cancels all of them.
- A citizen who loses the link must contact the office.
- Numbers are unverified, so a false or someone else's number can be entered.

## Test results

Hosted project, production build on `localhost:3000`, guest mode.

| Check                                                                                                      | Result                                                      |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 14 public pages, English and Kannada (`/kn`), 320 to 1440 px: heading, overflow, errors, admin links       | PASS                                                        |
| Guest form to review step, English and Kannada, 320, 390, 1440 px; nothing submitted                       | PASS                                                        |
| Altered tracking link refused (screen and API 401)                                                         | PASS                                                        |
| Tracking without a session 401; invalid submission 400; OTP route 503                                      | PASS                                                        |
| Visitor key: complaints, attachments, history, notes, feedback, audit logs, notifications, profiles, roles | PASS (all refused)                                          |
| Visitor key: private evidence buckets list nothing                                                         | PASS                                                        |
| Signed-out admin pages and APIs                                                                            | PASS (earlier build)                                        |
| Admin tabs, CMS operations, uploads, completion workflow                                                   | NOT TESTED (`scripts/qa/admin-accept.mjs` ready)            |
| Submission to resolution to citizen view                                                                   | NOT TESTED (`scripts/qa/journey.mjs` ready, needs approval) |
| Phone camera and gallery                                                                                   | NOT TESTED                                                  |
| `npm run test:concurrency` (local temporary database)                                                      | PASS (500 numbers, unique, no gaps)                         |
| `npm run lint`                                                                                             | PASS (0 errors, 1 earlier warning)                          |
| `npm run typecheck`                                                                                        | PASS                                                        |
| `npm test`                                                                                                 | PASS (149 of 149, 20 files)                                 |
| `npm run build` against hosted settings, with only the five app variables                                  | PASS                                                        |

The hosted database was behind the application earlier in the day; the owner ran `supabase/apply/phase13b_live.sql`, after which the schema comparison found nothing missing.

## Mandatory blockers

1. Signed-in admin and CMS acceptance run.
2. One approved live complaint journey.
3. The owner's check of the Supabase Auth settings: no registration without an invitation.
4. The owner's decision on whether the GitHub repository stays public.
5. Production environment variables and Supabase redirect URLs (see the checklist).
6. A fresh Supabase secret key and database password for real use.
7. Vercel refuses uploads above 4.5 MB, while the app allows larger photos and PDFs.

## Content still required

Biography and profile text, gallery import and publication, constituency figures, publications, news, contact details. See `phase12-content-inventory.md`.

## Other open items

No Content Security Policy. Hero video has no pause control (WCAG 2.2.2). A local env file must not contain a `NODE_ENV` line. The two QA scripts have never run; they need `puppeteer-core` installed by hand (see the [testing checklist](../handover/13-TESTING-CHECKLIST.md)).

## Addresses (when the app runs locally)

| Page                  | Address                                 |
| --------------------- | --------------------------------------- |
| Home                  | <http://localhost:3000/>                |
| Submit a complaint    | <http://localhost:3000/services#submit> |
| Track by private link | <http://localhost:3000/services#track>  |
| Admin gateway         | <http://localhost:3000/office-access>   |
