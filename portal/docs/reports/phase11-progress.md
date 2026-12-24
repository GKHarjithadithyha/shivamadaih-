# Phase 11 progress (checkpoint)

Updated: 2026-12-24. Read this first if the session is interrupted.

## Done

- **Step 1, live schema (read-only):** 30/30 tables with matching columns. 21/21 app RPCs with matching argument names; the extra `rls_auto_enable` was already on live. 7 buckets. Anon reads of protected tables are refused. Script: `scratchpad/p11/verify-live.mts`.
- **Twilio diagnosis:** no env file on this machine sets any `TWILIO_*` or `SMS_*` value. The dev server loads only `D:/gov/.env.local`. Script: `scratchpad/p11/twilio-diag.mjs`, which prints names only.
- **Code fixes by Claude:**
  - `app/[[...slug]]/loading.tsx` deleted from the working tree. It is still staged in the merge, which is left untouched.
  - `package.json`: `dev` now runs `next dev --webpack -H 127.0.0.1`.
  - `lib/supabase/db-error.ts`: schema-missing codes map to a clear message, and the generic database error now has a safe exposed message.
  - `app/admin/(panel)/error.tsx`: wording changed.
  - `modules/publications/actions.ts`: Publish is refused without a PDF.
  - `app/admin/(panel)/publications/[id]/page.tsx`: Publish is hidden until a PDF exists.
- **Unknown routes:** `/no-such-page`, `/kn/no-such-page`, `/works/extra`, `/api` and `/api/session` all return 404. `/` returns a 307 server redirect.
- **Image run 1 is inconclusive.** Its evidence is in `scratchpad/p11/img-suite-run1.jsonl` and `qa-evidence/p11-run1/`. The steps ran before hydration, and the owner was also using the QA window.
- **Image run 2 (live): 16 of 16 pass.** Evidence is in `scratchpad/p11/img-suite2.jsonl` and `qa-evidence/p11/`.
  - Tests 1–7 and 13–16 passed in the full run. Tests 8–12 passed in a `resume` rerun, because the owner's clicks had moved the tab during tests 10 and 11.
  - The upload API returns 201 for JPEG, PNG and WebP. Cover, reorder, replace, location and Save draft all worked.
  - After reload, the order (d, c, b), the cover (b) and the location all persisted.
  - In the database, all 3 files are WebP, 1200×800, with sha256 and pHash, and are present in Storage.
  - Completion NO leaves the post unchanged. Completion YES as draft gives `completed` + `draft`, with 3 photos and one record.
  - The draft does not appear on `/works`, `/upcoming`, `/kn/works` or `/kn/upcoming`.
  - Library: multi-upload works. A re-upload is flagged `duplicate` with a warning, and no row is added.
  - The caption is saved in English and Kannada and shows after reload. Deleting a photo that is in use is refused with a clear message.
  - The 9 MB photo from run 1 was stored as a 1272 KB WebP.

## Admin suite (live, `scratchpad/p11/regress-admin.mjs`)

- **Run 1:** sections A–C pass (session, 26 routes, sidebar, search and filters, 10 upload-API cases, GIF refused in the UI). D1 failed because of the script: the Kannada title sits in a hidden tab. D2 and D3 then opened `/admin/works/undefined`.
- **Run 2 (sections D–I):** the script now clicks the Kannada tab and marks dependent tests BLOCKED when their record is missing.
  - D1, D4, D5 and D6 (works, events, public meetings) pass. E1 and E3 (news) pass. G1 and G2 pass: Publish is hidden without a PDF.
  - D2, D3 and E2 failed because of the script, not the app. Triple-click did not select the old title, so the new title was typed onto it.
  - F1 was a script failure: an ambiguous `album_media` embed (PGRST201). A separate live read confirms the app saved the album as a draft with 1 photo (`ce24813e…`, media `b18f2cc9…`). F2–F4 were BLOCKED.
- **Run 3 (last attempt per issue):** D1–D4, E1–E3 and F2–F4 all pass (10 of 10). F4 confirms the P11-B2 fix on live.

## Phase 11 complete

- Report: `docs/reports/phase11-regression-report.md`. Raw results: `docs/reports/qa-evidence/p11/results/`.
- QA clean-up applied: 0 leftovers. The owner's photograph is untouched.
- Lint, typecheck, 119 tests and the build pass. The build needs the env loaded and `NODE_ENV` unset (P11-N5).
- The rest of this file is the checkpoint history. The QA table below was cleaned up.

## Codex tasks

- **P11-B1 (done, reviewed):** duplicate uploads return the existing photo before storing. Complaint-evidence rollback checks the row first.
- **P11-B2 (done, reviewed):** `deleteMedia` now removes references from soft-deleted albums, news and publications on FK 23503, then retries once. No migration was needed. 119 tests pass.

## QA records to clean up (live)

| Kind | Id or path | Name | Used |
|---|---|---|---|
| media | `b0e6eca1-3bcd-4be6-b85c-8ed046dfbe1a` | `QA_TEST_p11_lib1.jpg` (WebP, 11 KB) | no |
| media | `4bdc544a-b27f-4e33-a389-acdb34e6cbbc` | `QA_TEST_p11_large.jpg` (WebP, 1272 KB) | no |
| post | `e3cad45b-23b1-43c0-8a49-bf84f6421ab7` | `QA_TEST_P11 upcoming project` (completed, draft) | 3 `post_media` rows |
| media | `04ca9c93…` | `QA_TEST_p11_a.jpg` (replaced; library only) | check |
| media | `5d879934…` | `QA_TEST_p11_b.png` (cover of the QA post) | QA post |
| media | `241f06ee…` | `QA_TEST_p11_c.webp` | QA post |
| media | `0484c5af…` | `QA_TEST_p11_d.jpg` | QA post |
| media | `8e53903a…` | `QA_TEST_p11_lib2.png` (QA caption) | check |
| media | `08a03af2…` | `QA_TEST_p11_lib3.webp` | check |

Full ids are in `scratchpad/p11/state.json`. The audit log rows from these saves cannot be deleted, because the log is append-only.

The media row created 2026-12-24 11:24 UTC (`Screenshot 2026-12-24 150546.png`) belongs to the owner. Do not touch it.

## Blockers

- Twilio: the values must be put in `D:/gov/.env.local` (names in `.env.example`), then the dev server restarted.

## Next action

1. Signed-out public suite `scratchpad/rig/qa-public-p11.mjs` (running).
2. Admin regression suite `scratchpad/p11/regress-admin.mjs`, run in the QA Chrome window on port 9333.
3. Check the Codex status once, then review its work.
4. Clean up the QA records, run the final checks, and write the report.
