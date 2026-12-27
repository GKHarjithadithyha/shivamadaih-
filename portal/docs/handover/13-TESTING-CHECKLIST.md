# Testing checklist

Record revision, date, environment, device and role in a private test log. Enter pass, fail or Not verified with a redacted evidence reference. Leave personal details and link tokens out. Start with [local setup](03-LOCAL-SETUP.md). Use isolated data for writes unless the owner has approved the connected target.

## Browser scripts

Neither script has ever run. Results are **Not verified**. In `portal/` install the optional dependency with `npm install --no-save puppeteer-core`. If a script does not start, use the manual rows below. Start the app at `http://localhost:3000`. Start Chrome with `--remote-debugging-port=9333 --user-data-dir="<empty-directory>"` using a fresh empty directory. Sign in as admin in that Chrome. Keep debugging local and close that Chrome after testing.

- `node scripts/qa/admin-accept.mjs --read-only` opens pages only.
- `node scripts/qa/admin-accept.mjs` writes `QA_TEST_` records on the connected project and attempts removal. Review `leftovers` and confirm cleanup.
- **Blocked pending written owner approval.** `node scripts/qa/journey.mjs --approved` creates one permanent complaint. The flag does not grant approval. Never retry submission after a timeout. Inspect the case list first. Use the same case for subsequent checks.

## Run sheet

| Action                                                                                                                          | Expected result                                                                                                 | Result |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------ |
| Run lint, typecheck, tests and build from [setup](03-LOCAL-SETUP.md)                                                            | No errors. Compare lint with [baseline](01-START-HERE.md).                                                      |        |
| Open `/api/v1/health`, then home and `/kn`                                                                                      | Healthy response. Both pages render and navigation preserves language.                                          |        |
| Open `/admin/dashboard` signed out, then sign in via `/office-access`                                                           | Login redirect followed by authorised dashboard.                                                                |        |
| Try Staff as editor and Media library as officer. Sign out and revisit.                                                         | Denied for unauthorised roles. Signed-out browser cannot return.                                                |        |
| Compare dashboard cards with filtered lists. Open recent media.                                                                 | Counts and targets agree for this role.                                                                         |        |
| Upload a cleared image twice, review it and edit both alt texts.                                                                | Second upload reuses the file. Reload retains edits.                                                            |        |
| Run [CMS steps](08-ADMIN-CMS-GUIDE.md) on each collection. Test enabled and disabled PDF download.                              | Draft hidden, published edits visible, archived hidden, restored draft hidden. Download route respects setting. |        |
| Complete a project and check archive and both public collections.                                                               | One record moves to the right collection.                                                                       |        |
| Check homepage, About, constituency and contact in both languages.                                                              | Approved fields, links and images match.                                                                        |        |
| Submit invalid phone, missing consent and invalid file separately on a test target.                                             | Validation prevents creation.                                                                                   |        |
| On the Vercel preview, upload a photo of 5 to 10 MB as staff.                                                                   | Fails until the [4.5 MB limit](11-KNOWN-ISSUES.md) is solved. It works locally.                                 |        |
| On the Vercel preview, open every address signed out of Vercel.                                                                 | The Vercel login stops each one, `/api/v1/health` included.                                                     |        |
| Use physical cameras on an approved test target. Deny permission, retake and upload.                                            | Usable recovery and correct orientation.                                                                        |        |
| After written approval only, run the single guest journey above or submit once manually.                                        | One reference and private link. No SMS.                                                                         |        |
| Open link in a clean browser. Change a signature character and try again in another clean browser.                              | Correct case opens. Changed signature fails.                                                                    |        |
| Wait 15 minutes without reopening. Request the tracking view without a fresh token.                                             | Expired cookie fails. Original link still opens.                                                                |        |
| Move the case through review, action initiated and action taken. Add bilingual public updates and resolution evidence. Resolve. | Only public fields appear. Resolution evidence appears after resolution.                                        |        |
| Send feedback and reopen with a reason on an eligible case.                                                                     | Feedback persists. Timeline shows reopened. Draft resolution is hidden.                                         |        |
| Check anonymous evidence access and a different officer's case access.                                                          | Neither can read protected evidence outside its scope.                                                          |        |
| Remove temporary fixtures and inspect script summary.                                                                           | No unexplained leftovers. Retain approved permanent case.                                                       |        |
