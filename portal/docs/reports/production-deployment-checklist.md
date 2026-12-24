# Production deployment checklist (Vercel)

Status on 24 December 2026: **do not release to production yet.** Complete items 1 to 4 first. For the protected preview follow [Vercel deployment](../handover/14-VERCEL-DEPLOYMENT.md) instead.

## Before the first deployment

- [x] Database update applied by the owner (`supabase/apply/phase13b_live.sql`).
- [ ] 1. Sign in locally and run the admin acceptance and complaint journey tests.
- [ ] 2. Supabase project `tohzrgilkuztwgdrplvk`, Authentication: check that "Allow new users to sign up" is off. Put a fresh secret key and database password in use ([steps](../handover/15-ROLLBACK-AND-RECOVERY.md#replace-keys)).
- [ ] 3. Decide whether the GitHub repository stays public. It must hold no key, personal data or complaint.
- [ ] 4. Vercel project: Root Directory `portal`, framework Next.js, install `npm ci`, build `npm run build`, Node.js 24.x. The first deployment of a new project is always production, so do not import the repository. Follow the steps in [Vercel deployment](../handover/14-VERCEL-DEPLOYMENT.md). Vercel refuses uploads above 4.5 MB ([known issues](../handover/11-KNOWN-ISSUES.md)).
- [ ] 5. Set these Vercel environment variables (values never go in Git):

| Name                                   | Value or use                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase project URL                                                            |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key                                                                 |
| `SUPABASE_SECRET_KEY`                  | Secret key, server only. Also signs tracking links, so changing it cancels them |
| `APP_URL`                              | The real `https://` address                                                     |
| `CITIZEN_OTP_REQUIRED`                 | `false`                                                                         |

Do not set `NODE_ENV`. No Twilio or SMS variables are needed for this release.

- [ ] 6. Supabase Authentication: set Site URL to the production domain; add `https://<domain>/admin/auth/callback`, `https://<domain>/admin/auth/callback?next=/admin/reset-password` and `https://<domain>/admin/confirm` to the redirect list.
- [ ] 7. Import the gallery (`npm run import:gallery`, dry run first), then review and publish albums in the admin panel.

## After deployment

- [ ] Open every public page in English and Kannada.
- [ ] Sign in at `https://<domain>/office-access`; open Dashboard and Media Library.
- [ ] Open the private tracking link of the test complaint.
- [ ] Test password recovery with the owner's address.
- [ ] Upload a photo from a real phone camera.

## Later: turning OTP on

Add `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` (and `TWILIO_MESSAGING_SERVICE_SID` for status SMS; in India register sender and templates for DLT), then set `CITIZEN_OTP_REQUIRED=true`. Existing private links keep working.
