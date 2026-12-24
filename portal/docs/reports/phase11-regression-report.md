# Phase 11 regression report

Date: 2026-12-24. Workspace: `D:\shivamadaih-integration\portal`, branch `integration/merge-main`. The merge of `origin/main` is still in progress. Nothing was committed, pushed or deployed.

## 1. Summary

- **Live database:** Phase 10 brought the live database up to date. A read-only check found 30 of 30 tables and 21 of 21 app functions, with the expected storage buckets. Signed-out reads of protected tables are refused.
- **Live browser and API tests:** 151 test cases ran against the live project. 135 passed, 16 were partial and none failed. In Phase 09, 158 live test cases gave 97 passed, 49 failed and 12 partial.
- **Phase 09 defects:** of 20 defects, 14 are resolved and verified. 1 could not be reproduced (QA-20), 1 is fixed but cannot be triggered on live (QA-18), 1 is partly verified (QA-10), and 3 need the owner (QA-11, QA-16, QA-17).
- **New defects:** this phase found 5. Three were fixed and verified (P11-N2, P11-N3, P11-N4). Two need the owner (P11-N1 favicon, P11-N5 `NODE_ENV` in the env file).
- **Final checks:** lint, typecheck, 119 automated tests and the production build all pass.
- **QA data:** every QA record and file this audit created on live was removed, and the owner's photograph is untouched.
- **Ready for client use:** content management is ready. The complaint workflow is not ready until Twilio is configured (QA-11) and the Supabase Auth URLs are corrected (QA-16). Release also needs the merge and these fixes committed and deployed, which requires the owner's approval.

## 2. How the tests were run

| Kind | What | Where |
|---|---|---|
| Live | Read-only schema check (Step 1) | Live Supabase, through the REST API |
| Live | Signed-out public suite: 104 cases | Dev server on `http://localhost:3000` connected to live Supabase, in a separate Chrome profile |
| Live | Image upload suite: 16 cases | Same, signed in as the Super Admin |
| Live | Admin regression suite: 31 cases | Same, signed in as the Super Admin |
| Simulated | 119 Vitest tests in 16 files, with Supabase and Twilio mocked | Local |
| Local | Lint, typecheck, production build | Local |

- The dev server ran with `next dev --webpack`. It took the environment from `D:/gov/.env.local` at start-up. No secret was printed or copied.
- All test data was named `QA_TEST_P11…` or `QA_TEST_p11_…`. No test content was published, and no real content was changed.
- No SMS or email was sent. No complaint was created on live.
- The browser scripts wait for hydration, check the URL and heading, and wait for the real network response. They then confirm each result with a separate live database read.
- Failures caused by the test scripts were fixed and rerun, at most twice per issue. They are counted once, under the final result.

Raw results are in `docs/reports/qa-evidence/p11/results/`, and the screenshots are in `docs/reports/qa-evidence/p11/`.

## 3. Live results

### 3.1 Schema (Step 1)

| Check | Result |
|---|---|
| Tables | 30 of 30, with matching columns |
| App functions (RPCs) | 21 of 21, with matching argument names |
| Storage buckets | Present, with the expected public and private settings |
| Signed-out reads of protected tables | Refused |
| Phase 10 totals (owner's run) | 30 tables, 22 public functions, 55 policies, 0 tables without RLS, 1 active Super Admin |

### 3.2 Signed-out public suite: 104 cases, 88 passed, 16 partial, 0 failed

| Group | Cases | Result |
|---|---|---|
| Public pages, English and Kannada | 28 | All return 200. No error boundary (Phase 09 had 11) and no broken images. 12 pass and 16 are partial (below). |
| Responsive, 7 widths | 42 | 42 pass, with no horizontal overflow and no error boundary |
| Unknown addresses | 6 | 5 return 404. `/admin/no-such-section` redirects signed-out visitors to sign-in (307). |
| Internal links | 1 (29 links) | 0 broken |
| Admin pages, signed out | 22 | 22 show the sign-in page |
| Admin API, signed out | 4 | 4 return 401 |
| Health | 1 | 200 |

The partial pages are of two kinds:

- **No live content to show:** constituency, works, inaugurations, meetings, news and upcoming, in both languages (12 pages). Each one loads and shows its empty-state message, because nothing is published on live yet. The script detects the empty-state text only in English, so the Kannada pages are inferred from their English counterparts.
- **Submission not run live:** services and contact, in both languages (4 pages). The forms load, and the contact form's department list has 13 options. A full complaint submission was not run live, because it would create a complaint and audit rows that cannot be deleted, and SMS is not configured.

The only console error on any page is a 404 for `/favicon.ico` on the first load (P11-N1).

### 3.3 Image upload suite: 16 of 16 passed

- The upload API returns 201 for JPEG, PNG and WebP.
- Choosing the cover, reordering, replacing a photo, the location and Save draft all work. The order, cover and location persist after a reload.
- Each stored file is WebP, 1200×800, with sha256 and pHash, and is present in Storage. A 9 MB photo was stored as a 1272 KB WebP.
- Marking a project as completed creates one draft record with its 3 photos. The draft does not appear on the public pages.
- Multi-upload in the media library works. A re-upload is reported as a duplicate, and no row is added.
- Captions save in both languages. Deleting a photo that is in use is refused with a clear message.

### 3.4 Admin regression suite: 31 of 31 passed

| Area | Cases | Result |
|---|---|---|
| Session and navigation | 4 | Session kept. All 26 admin routes load, including the dashboard and media library. All 16 sidebar links work. An unknown section and a zero id show "Not found". |
| Search and filters | 1 | A search hit, the no-match message, the draft and published filters, and media search all work |
| Upload API | 1 (10 cases) | JPEG, PNG and WebP return 201. A duplicate returns 200 with the existing id. GIF returns 415, a fake image 415, a missing bucket 400, a private bucket 400, and a file over 10 MB 413. |
| Upload UI | 1 | A GIF is refused in the browser ("Use a JPEG, PNG or WebP photograph."), and no request is sent |
| Completed works | 4 | Create draft (English and Kannada), edit and reload, archive, the archived filter, restore to drafts, delete |
| Events, public meetings | 4 | Create draft, then delete from the list |
| News | 3 | Create draft, preview, edit and reload, archive, delete |
| Albums | 4 | Create with a photo, the photo after reload, archive, delete, then delete that photo from the library |
| Publications | 5 | Create draft. Publish is hidden without a PDF, and the server refuses Publish without a PDF ("Upload the PDF before publishing."). PDF upload works. Archive and delete. |
| Constituency | 2 | A hidden figure is saved, is not visible to signed-out visitors, and is deleted. The homepage, settings and constituency forms load (not saved, so real content is unchanged). |
| Complaints | 2 | CSV export returns 200 `text/csv`. A reversed date range returns 400. An invalid phone and missing consent return 400. Tracking returns 503 `SMS_NOT_CONFIGURED`. No complaint row was created. |

The album case "create with a photo" passed on the live database read: draft status with 1 photo. The suite's own check used an ambiguous query and was corrected afterwards. That case was not rerun, to avoid a second test album.

Three script errors were found and fixed. Each was rerun within the two-attempt limit:

- The Kannada title is in a hidden language tab, so the script must open the tab first.
- A triple-click did not select the old title, so the new title was typed onto it.
- The album and photo relationship needs an explicit embed name (PGRST201).

## 4. Phase 09 defects: status in Phase 11

| ID | Title | Phase 11 status | Evidence |
|---|---|---|---|
| QA-01 | Live database 9 migrations behind | **Resolved** | Phase 10 applied; Step 1 check |
| QA-02 | Photo uploads fail | **Resolved, live** | Image suite 16/16; upload API cases |
| QA-03 | Dashboard and media library do not load | **Resolved, live** | All 26 admin routes load |
| QA-04 | Works, events, meetings, upcoming cannot be saved | **Resolved, live** | Works, events and meetings cases; image suite |
| QA-05 | News fails | **Resolved, live** | News cases; `/news` loads |
| QA-06 | Albums and gallery fail | **Resolved, live** | Album cases; `/gallery` loads |
| QA-07 | Publications fail | **Resolved, live** | Publication cases; `/publication` loads |
| QA-08 | Constituency fails | **Resolved, live** | Constituency case; `/constituency` loads |
| QA-09 | Home page fails | **Resolved, live** | `/` and `/kn` return 200 with no error boundary |
| QA-10 | Complaints cannot be submitted | **Partly verified** | API validation works on live. A full submission was not run live; it passes in the mocked tests. |
| QA-11 | Complaint tracking (SMS) unavailable | **Open: owner configuration** | No Twilio values are set. The API now returns a clear 503 `SMS_NOT_CONFIGURED`. Mocked tests pass. |
| QA-12 | CSV export fails | **Resolved, live** | Export case |
| QA-13 | Complaint stories and department list missing | **Resolved, live** | 13 departments on `/contact` in both languages. The stories function returns 200, with no server errors in the dev log. The stories list is empty because nothing is published yet. |
| QA-14 | Unknown addresses return 200 | **Resolved, live** | 5 unknown addresses return 404. The catch-all `loading.tsx` was removed (Option A). |
| QA-15 | `next dev` fails with the default bundler | **Resolved** | `dev` runs `next dev --webpack -H 127.0.0.1`. Every Phase 11 run used it. |
| QA-16 | Supabase Auth URLs do not match | **Open: owner action** | A Supabase Dashboard setting (section 7) |
| QA-17 | No message when a complaint status changes | **Open: owner decision** | Codex confirmed no such notification exists |
| QA-18 | Misleading database error messages | **Fixed; not triggerable on live** | Clearer messages in `lib/supabase/db-error.ts` and the admin error page. The live schema is now complete, so the error cannot occur there. |
| QA-19 | Publication can be published without its PDF | **Resolved, live** | Publish is hidden without a PDF, and the server refuses it |
| QA-20 | Bucket size limit below the app limit | **Not reproduced** | A 9 MB photo was stored as a 1272 KB WebP. A file over 10 MB gets a clear 413 from the app. |

## 5. New defects found in Phase 11

| ID | Sev | Title | Status |
|---|---|---|---|
| P11-N1 | P3 | `/favicon.ico` returns 404 on the first page load. The app has no site icon, and neither does the reference design. | Open: the owner to supply an icon |
| P11-N2 | P2 | A photo used by a deleted (soft-deleted) album, news item or publication could never be deleted from the media library (FK 23503) | **Fixed (Codex P11-B2), verified live** |
| P11-N3 | P2 | A duplicate upload was detected only after the file was stored, and the exact-match check was not limited to one bucket | **Fixed (Codex P11-B1), verified live**: a duplicate returns 200 with the existing id, and no row is added |
| P11-N4 | P2 | After a failed save of complaint evidence, the file clean-up was not reliable | **Fixed (Codex P11-B1), mocked tests only**: the clean-up now uses server storage access, and removes the file only when no evidence row points to it |
| P11-N5 | P3 | `D:/gov/.env.local` sets `NODE_ENV=development`, and `next build` refuses to run with it | Open: the owner to remove that line from the env file and from any deployment settings |

Remaining risks reported by Codex, not reproduced:
- Two identical uploads at the same moment can both be stored.
- A failed Storage removal can leave an unused file behind.
- The P11-N2 clean-up and its retry are separate requests, so a restore in between could race.

During cleanup, one Storage object (`QA_TEST_p11_b.png`) still existed right after its row was deleted through the UI. The cleanup's own fallback removed it. The likely cause is the script checking Storage before the app had finished removing the object; it was not confirmed.

## 6. Code changes in this phase

All changes are uncommitted in the working tree, and the staged merge is untouched.

| File | Change | By |
|---|---|---|
| `app/[[...slug]]/loading.tsx` | Removed (Option A), so unknown addresses return 404 | Claude |
| `package.json` | `dev` script: `next dev --webpack -H 127.0.0.1` | Claude |
| `lib/supabase/db-error.ts` | A missing schema maps to "The database is missing an update, so nothing was changed…" (503). The generic error has a safe message (500). | Claude |
| `app/admin/(panel)/error.tsx` | Clearer wording | Claude |
| `modules/publications/actions.ts` | Publish is refused without a PDF | Claude |
| `app/admin/(panel)/publications/[id]/page.tsx` | Publish is hidden until a PDF exists | Claude |
| `app/api/v1/admin/media/route.ts`, `modules/media/hash.ts`, `modules/media/upload.ts` | Duplicate check before storing, limited to the bucket; clean-up result logged | Codex (P11-B1), reviewed |
| `app/api/v1/admin/complaints/[id]/photos/route.ts` | Safer evidence clean-up | Codex (P11-B1), reviewed |
| `modules/media/actions.ts` | On FK 23503, remove references from soft-deleted content, then retry the delete once | Codex (P11-B2), reviewed |
| `tests/integration/admin-writes.test.ts` (new), `tests/unit/twilio-verify.test.ts` | Mocked tests for the above and Twilio | Codex, reviewed |

No migration was needed, and the live schema was not changed by this phase.

## 7. Owner actions

1. **Twilio (QA-11):** set `TWILIO_ACCOUNT_SID` (starts with `AC`), `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SERVICE_SID` (starts with `VA`). Put them in `D:/gov/.env.local` and in the deployment settings, then restart the server. After that, test tracking with your own phone number.
2. **Supabase Auth URLs (QA-16):** in Supabase Dashboard, Authentication, URL Configuration, set the Site URL to the live address. Add the redirect URLs `<address>/admin/auth/callback` and `<address>/admin/confirm` for each environment, including `http://localhost:3000` for development.
3. **Complaint status messages (QA-17):** decide whether citizens should get an SMS when their complaint status changes.
4. **Site icon (P11-N1):** supply an icon file.
5. **Build environment (P11-N5):** remove `NODE_ENV=development` from the env file. The build also needs the Supabase variables at build time, because some pages are pre-rendered.
6. **Release:** approve finishing the merge and committing it with these fixes. Deployment is a separate approval.

## 8. QA data clean-up (live)

- **Removed:** 12 photos (11 in the final clean-up, plus 1 in the album test), 1 post, 2 news items, 1 album with its photo link, 1 publication with its PDF, and 1 constituency figure (in the test). The 4 posts from the admin suite were deleted by the suite itself.
- **Checks:** a dry run came first. Every record matched was one this audit had recorded, and no real content referred to any QA photo.
- **Leftovers:** 0 records, and the Storage objects are gone.
- **Live media now:** 1 row, the owner's `Screenshot 2026-12-24 150546.png`, which is unchanged and whose file is present. Complaints on live: 0.
- **Kept:** the append-only audit log keeps rows for these test actions. The complaint rate-limit counters hold hashed entries from the validation probes.

## 9. Final checks

| Check | Result |
|---|---|
| `npm run lint` | 0 errors, 1 existing warning (`postcss.config.mjs`) |
| `npm run typecheck` | Passed |
| `npm test` | 119 of 119 passed (16 files) |
| `npm run build` (`next build --webpack`) | Passed, with the same environment as the dev server. It fails without the Supabase variables, and with `NODE_ENV=development` (P11-N5). |

## 10. Not tested

- Full complaint submission, tracking with SMS, and status changes on live (no Twilio; would create records that cannot be deleted).
- Saving the homepage, settings and constituency profile forms on live (they would overwrite real content).
- Staff invitation, role changes and sign-out on live (not allowed).
- Editing an event or public meeting after creation. They use the same editor as completed works, which was tested.
- Accessibility (keyboard, screen reader) and performance.
- The `admin/` application added by the merge.
