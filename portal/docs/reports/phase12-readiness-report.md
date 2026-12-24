# Phase 12 readiness report

Date: 24 December 2026. Working copy: `D:\shivamadaih-integration\portal`, branch `integration/merge-main`.

Nothing was pushed or deployed. No real SMS was sent. Nothing was written to the live Supabase project in Phase 12.

## How to read this report

Results come from three sources. Each result below says which source it comes from.

| Label | Meaning |
| --- | --- |
| **Live (read-only)** | A read against the live Supabase project. No data was changed. |
| **Simulated** | A production build (`next build --webpack`, `next start`) running against a local isolated stand-in: embedded PostgreSQL 17 with every migration and RLS policy, PostgREST, simulated Auth and Storage, and an SMS sink in place of Twilio. All data was synthetic (`QA_TEST_`). |
| **Automated** | Unit and integration tests, with SMS providers mocked. |

The Phase 11 live regression (151 tests, 135 pass, 16 partial, 0 fail) is still the latest live end-to-end run. It is in `phase11-regression-report.md`.

## 1. Local checkpoint

- Merge commit **`29a1f69`** ("Merge origin/main into integration/merge-main"). Its parents are `168787b` and `45dcc55`.
- It keeps both developers' work, the authentication repair and the Phase 11 fixes.
- Before the commit, a secret scan of all staged and unstaged changes found only test fixtures. QA screenshots and logs are kept out of git (`portal/docs/reports/qa-evidence/` is in `.gitignore`).
- The Phase 12 changes listed below are **not committed**.

## 2. Completed functionality

### Backend and complaint system (Codex, task P12-B1, reviewed by the lead)

- **Status SMS.** A citizen gets one SMS when the complaint moves to in progress, resolved or closed. There is no SMS when it is closed as spam. The SMS is sent only if the citizen gave consent and the mobile number is valid (`modules/complaints/notifications.ts`).
- **No duplicates.** Each status message is claimed once in the existing `notifications` table, keyed on complaint and status. A second attempt finds the claim and sends nothing.
- **Failures never block a status change.** The status is saved first. Any SMS or logging failure is caught and logged without the citizen's number.
- **Provider order for status SMS:** Twilio Messaging Service, then the SMS webhook, then nothing.
- **SMS requests time out after 10 seconds.**
- **OTP tracking.**
  - A resend cooldown of one code per number per 60 seconds, on top of the existing limit of 30 requests per IP per hour.
  - Codes expire after 5 minutes. Each challenge allows at most 5 attempts.
  - Twilio Verify results of canceled, expired, max_attempts_reached, failed or deleted now count as a wrong code, not as an outage.
- **Private evidence.** A citizen sees resolution photos only when the complaint is resolved, or closed in the normal way. Photos are shown only from the `resolution-evidence` bucket, only under that complaint's folder, and only through short-lived signed URLs.
- **Duplicate uploads.** When two identical photos are uploaded at the same moment, the loser of the race now gets the winner's record back instead of an error. Storage clean-up is retried 3 times.
- **New migration `20261226000200_complaint_numbers_media.sql` (not applied anywhere live).**
  - It adds a unique index on active public media by bucket and hash.
  - It lets complaint numbers grow past 999,999.
  - `complete_schema.sql`, `verification.sql` and `types/database.ts` were updated to match.

### CMS, public site and build (Claude, task P12-F)

- **Favicon.** `app/icon.svg` is drawn from the existing header mark: the same landmark icon and colours as the site header. There is no logo image file in either repository, so no image was used.
- **NODE_ENV build problem.** The fix is permanent and safe:
  - **Cause.** `.env.example` had a `NODE_ENV=` line. It was copied into `D:\gov\.env.local` as `NODE_ENV=development`, and `next build` refuses to run with that value.
  - **Template.** The line in `.env.example` is replaced by a comment saying not to set `NODE_ENV`.
  - **Check.** `npm run check:env` now reports any `NODE_ENV` value as a problem. It catches the line in the real env file (**Live (read-only)**, names and status only).
- **Env check.** `npm run check:env` now also checks the format of `TWILIO_MESSAGING_SERVICE_SID` (optional).
- **Content inventory and import plan:** `docs/reports/phase12-content-inventory.md`. No client content was published.

## 3. Backend and API readiness

| Check | Result | Source |
| --- | --- | --- |
| `npm test` | 134 of 134 pass, 17 files | Automated |
| `npm run test:concurrency` | Pass: 500 concurrent complaint numbers are unique with no gaps; one of two mutual duplicate closures is refused | Automated (local PostgreSQL) |
| `npm run typecheck` | Pass | Automated |
| `npm run lint` | 0 errors; 1 warning that was already there (`postcss.config.mjs`) | Automated |
| Production build with the real env | See section 10 | Build |

## 4. Complaint workflow readiness

All of the following ran in a browser against the production build. **Simulated**, synthetic data.

| Journey | Result |
| --- | --- |
| Admin signs in. The only role present is `super_admin`. | Pass |
| Citizen (English, desktop) submits a complaint with a photo and receives reference `RSM-2026-…`. The record and photo are stored. | Pass |
| Admin finds it in the list and moves it to under review, then in progress, with English and Kannada remarks. Exactly one status SMS reaches the sink (for in progress). | Pass |
| Citizen tracks it with an OTP. A wrong code is refused with a clear message. The right code then opens the timeline with the status and the admin's response. A second code request within 60 seconds is refused (429). | Pass |
| Admin uploads a resolution photo, saves a resolution note and resolves the complaint. Exactly one SMS is sent for resolved. The `notifications` table holds one row per status, both marked sent. The evidence is stored in `resolution-evidence`. | Pass |
| Citizen (Kannada, mobile 390 px) tracks it and sees the resolved status, the Kannada remark, the resolution note and the photo through a signed URL. No horizontal scrolling. | Pass |
| Evidence privacy. The local stand-in cannot enforce bucket privacy. Instead, the live buckets were read: `resolution-evidence`, `complaint-evidence` and `original-photos` are private. | Pass (**Live (read-only)**) |

The browser test script needed two corrections of its own: it waited on the wrong element, and it expected the wrong button label. After those corrections every journey passed. No application defect was found in these journeys.

## 5. CMS readiness

**Simulated**, synthetic data.

| Journey | Result |
| --- | --- |
| Completed work: create, upload 2 photos, save draft (not public), edit, save, publish. It appears exactly once on `/works` (English, desktop) and `/kn/works` (Kannada, mobile), with images loading. | Pass |
| Unpublish removes it from the public page. Archive keeps it hidden. | Pass |
| Upcoming project: publish and it appears on `/upcoming`. "Mark as completed", then **Go back** (NO): it stays upcoming. Then **Complete and publish** (YES): the same record becomes completed. It leaves `/upcoming` and appears once on `/works`. | Pass |
| Album: create, upload 2 photos, publish, shown on `/gallery` and `/kn/gallery` (mobile), unpublish removes it. | Pass |
| Public refresh: every change above showed on the next page load. | Pass |
| All 12 public pages in English (desktop) and Kannada (mobile): HTTP 200, no broken images, no horizontal scrolling. | Pass (24 of 24) |

Why a completed project can appear only once: a project is one record, and the page it appears on is worked out from that record's stage (`modules/site/queries.ts`).

**Not run end-to-end in Phase 12:**

- Functions and inaugurations, and public meetings. They use the same editor and the same page rule. Both pages load in both languages.
- News, publications and settings. Phase 11 covered these on live.
- Desktop Kannada and mobile English combinations. Admin screens on mobile.

## 6. Twilio readiness

- **Why tracking SMS does not work today.** The env file has no Twilio values and no SMS webhook (**Live (read-only)**, names only). Tracking therefore answers `503 SMS_NOT_CONFIGURED`.
  - The env check reports these names as missing: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID`.
  - It reports these as not set: `TWILIO_MESSAGING_SERVICE_SID`, `SMS_WEBHOOK_URL` and `SMS_WEBHOOK_TOKEN`.
- **Uses.** Twilio Verify is used for tracking codes. A Twilio Messaging Service is used for status messages.
- **Before real delivery to Indian numbers:**
  1. Turn on SMS delivery to India in the Twilio account.
  2. Create a Messaging Service with an approved sender, and put its SID in `TWILIO_MESSAGING_SERVICE_SID`.
  3. Register the principal entity on an Indian DLT platform (Entity ID), register the sender header, and set up the principal entity and telemarketer chain.
  4. Register the exact message templates, with their variable positions. Today's text is `Complaint {reference} is now {status}.`, in English only. Give Twilio the Entity ID, header and template IDs through its India onboarding process.
  5. Confirm separately with Twilio how Verify messages are routed to India.
- The code was tested only with mocked Twilio and the local SMS sink. Real Twilio delivery is not verified.

## 7. Content integration readiness

See `phase12-content-inventory.md`.

- **Live content (read-only):**
  - Settings hold only the English site name.
  - Hero, about, posts, news, albums and publications are all empty.
  - There is 1 media item, the owner's own upload, which was not touched.
  - There are 13 complaint categories and **0 departments**. Phase 11 reported "13 departments"; those were the categories.
- **Client assets found:** the 7 files in `public/` (banner photo, hero image and video, flags). The private photo archive named in the reference README is not on this computer.
- **Import plan.** The 9-step plan goes through the admin panel. It starts only after the owner approves the content.
- **Do not run** `backend/import-media.cjs`. It targets Cloudinary and the reference database schema.

## 8. Remaining defects and limits

| # | Item | Severity |
| --- | --- | --- |
| 1 | Each status sends at most one SMS per complaint. If a complaint is reopened and resolved again, the second "resolved" message is not sent. | Low |
| 2 | Saving a status waits for the SMS request. If the provider hangs, the admin waits up to 10 seconds. The status is already saved by then. | Low |
| 3 | The status SMS is in English only. The Kannada wording has to match the registered DLT template. | Owner decision |
| 4 | Complaint locations and photo captions are shown only in the admin panel, as in the reference design. | Owner decision |
| 5 | Albums are not linked to event posts. Albums can be unpublished but have no archive state. | Low |
| 6 | One lint warning that was already there, in `postcss.config.mjs`. | Cosmetic |

## 9. Required manual configuration (owner)

1. Add the Twilio values (section 6), or an SMS webhook, to the env file and to the hosting settings.
2. Complete the India DLT registration and templates (section 6).
3. In Supabase Auth, set the Site URL to the production domain. Add `/admin/auth/callback` and `/admin/confirm` on that domain as redirect URLs (QA-16).
4. Remove the `NODE_ENV` line from `D:\gov\.env.local`. Do not set `NODE_ENV` in the hosting settings either.
5. Add the departments in the admin panel. The forwarded status needs a department, and the assigned status needs a department or an officer.
6. Supply the photo archive and approve the content, so the import plan can start.
7. Decide whether complaint locations and captions should be shown publicly.
8. Approve applying migration `20261226000200` to live. Before it is applied, run a read-only check for duplicate active media; there is 1 media row today.

## 10. Final checks (this working copy, after all Phase 12 changes)

| Check | Result |
| --- | --- |
| `npm run lint` | 0 errors, 1 warning that was already there |
| `npm run typecheck` | Pass |
| `npm test` | 134 of 134 pass |
| `npm run test:concurrency` | Pass |
| `next build --webpack` with the real env (loaded, never printed; `NODE_ENV` left out) | Pass (exit 0); `/icon.svg` is built as a static route |

## 11. Exact items blocking production deployment

1. **No SMS provider is configured.** Citizens cannot track complaints: tracking answers 503 until the Twilio Verify values (or a webhook) are set.
2. **India DLT registration is not done.** Without it, SMS to Indian numbers will not be delivered reliably, both codes and status messages.
3. **The Supabase Auth URLs are not set for the production domain** (QA-16). Staff invitation and password links would point to the wrong place.
4. **There are no departments.** Complaints cannot be forwarded or assigned to a department.
5. **The public site has no published content.** It shows only built-in fallbacks until the owner approves the content and it is imported.
6. **The Phase 12 changes are not committed, and nothing is pushed.** A deployment needs a commit and push, which need separate approval.
7. **Production env.** The hosting settings need the full env set (section 9), without `NODE_ENV`.

Migration `20261226000200` is recommended before launch, but it does not block it.
