# Latest Rasswanth integration (24 December 2026)

## Latest remote commit

`2c9066333035044bffe0549b3dc44cc175650860`, the head of `origin/main` after `git fetch origin --prune`. The only other remote branch is `integration/backend-cms-grievance`, which is our own.

It was **already merged** (local merge commit `af4c358`). No new merge was made.

## Why the changes were not visible

1. The three gallery albums in the local preview database were drafts, so no photographs showed on public pages.
2. Some of the UI changes had not been carried into our rebuilt components during the merge.

## Changes carried over in this pass

| Area | Change |
|---|---|
| Styles | His "Public UI review" block: 44px tap targets, focus outlines, Kannada line height, mobile section headings, place captions, filter and viewer button sizes |
| Hero | Video pause/play button removed |
| Header and footer | Admin Portal link removed. Staff sign in at `/admin/login` |
| Home | About block removed; the page starts with the work sections |
| About | His biography text shows until the office saves its own in the admin panel |
| Complaints | Copy ID failure message; timeline newest first with ID and current status labels |
| Loading and error | Bilingual loading state and error page |
| Open items | An open project or album follows refreshed data |

Already present from the earlier merge: photo strips, photo places, gallery import of the 30 photographs, album categories, footer phone and email links.

## Deliberately not carried over

- His `records` database, `/api` routes, proxy and authentication. Our Supabase backend is unchanged.
- His lazy thumbnail helper (`next/image` already loads lazily) and his client-only loading of the complaint form (no visible effect).

## Accessibility note

Removing the pause button leaves the looping hero video with no on-page control. It still stays off for visitors who ask for reduced motion or data saving. WCAG 2.2 criterion 2.2.2 (Level A) expects a pause control, so consider restoring it before launch.

## Local preview

<http://127.0.0.1:3112/> (admin: `/admin/login`). It runs against a local stand-in database with test accounts, not the live project. The three gallery albums were published there only. A restart of the stand-in database empties it.

## Verification

| Check | Result |
|---|---|
| Typecheck | Pass |
| Lint | 0 errors, 1 earlier warning in `postcss.config.mjs` |
| Tests | 140 of 140 pass |
| Production build (stand-in settings) | Pass |
| Browser, desktop and mobile: home (both languages), about, works, inaugurations, meetings, gallery, contact, admin sign-in | All load; no console errors, broken images or sideways scroll |
| Complaint submit, copy ID, code tracking, timeline (mobile) | Pass, with synthetic data and a local SMS sink |

Not tested: the loading and error pages (not triggered), ordering of a timeline with several entries, admin screens after sign-in, the build with real project settings, and `test:concurrency` (the workflow was not changed).

## Before a live release

Live Supabase still lacks migrations `20261226000200` and `20261226000300`, and the gallery is not imported there. Until both are applied with separate approval, the live site will not show these photographs.

Screenshots: `docs/reports/qa-evidence/latest/`.
