# Admin CMS guide

Open `/office-access` and sign in with access supplied by the owner. The sidebar filters tabs by [role](05-DATABASE-AND-SUPABASE.md). Check public results signed out in both languages. Paths below start at the site root.

| Tab under `/admin/`                   | What staff do                                                      | Public destination                                                               |
| ------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Dashboard · dashboard                 | Compare counts, recent activity and media with the lists           | Internal                                                                         |
| Complaints · complaints               | Review, respond, resolve and prepare stories                       | [Private tracking and approved stories](09-COMPLAINT-WORKFLOW.md) on `/services` |
| Completed works · works               | Edit completed development records, dates, place and budget        | `/works`                                                                         |
| Functions and inaugurations · events  | Edit ceremonies, dates and photos                                  | `/inaugurations`                                                                 |
| Public meetings · public-meetings     | Edit meeting descriptions and photos                               | `/meetings`                                                                      |
| Upcoming projects · upcoming-projects | Manage stages and completion                                       | `/upcoming`                                                                      |
| Project archive · archive             | Search development records across stages and open their editors    | No separate public page                                                          |
| News · news                           | Set title, source, date, category and cover                        | `/news` and home                                                                 |
| Photo albums · albums                 | Group, order and cover photographs                                 | `/gallery`, home and selected collection                                         |
| Publications · publications           | Save book details, then attach PDF and set download permission     | `/publication` and home                                                          |
| Constituency · constituency           | Edit profile, public visibility and figures                        | `/constituency` and home                                                         |
| Media library · media                 | Upload, review, categorise and edit alternative text               | Pages using the image                                                            |
| Homepage and About · homepage         | Edit hero, links, biography, journey and vision                    | `/` and `/about`                                                                 |
| Departments · departments             | Maintain active routing choices. Not in the menu: open the address | Complaint options on `/services` and `/contact`                                  |
| Staff · staff                         | Invite, assign roles and activate or deactivate                    | Internal                                                                         |
| Website settings · settings           | Maintain identity, office details, hours and social links          | Shared site details and `/contact`                                               |

## Staff sign-in and roles

- `/office-access` leads to `/admin/login`. Staff sign in with e-mail and password. Visitors who are not signed in are sent there from every other staff page.
- Sign-in alone is not enough. The account also needs an active staff profile and a role. Without them the person sees "Access denied".
- Every page, action and upload checks the role again, and the database checks it once more with RLS.
- "Forgot password" gives the same answer whether or not the account exists. A new password has 12 to 72 characters and ends the person's other sessions.
- An invitation or reset link opens only the "Create your password" page. The panel, its uploads and its actions stay closed until the person saves a password or signs in with one. The check reads the sign-in method (`amr`) that Supabase signs into the session, in `lib/auth/session.ts`.
- Someone who accepted an invitation earlier without a password does not need a new account. They see the same page on their next visit, or use "Forgot password" for a fresh link.
- Only a Super Admin invites staff, changes roles and switches accounts off. Nobody can change their own access. The last active Super Admin cannot be removed.

| Role              | What it opens                                                                                                                               |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin       | Everything. Only this role manages departments, staff and settings, exports complaints, approves public stories and chooses another officer |
| Content editor    | Dashboard, all content tabs, Media library, Homepage and About                                                                              |
| Complaint officer | Dashboard and Complaints: own cases and the unassigned queue. Prepares public stories                                                       |

A person can hold more than one role. See [invitation and reset links](14-VERCEL-DEPLOYMENT.md#supabase-auth-addresses) for the addresses Supabase must allow.

## Publish safely

1. Create a draft. Enter both languages and select approved media. Save and reopen to check order and text. Portfolio entries and albums warn you when another editor saved first: reload and compare before you try again. In news, publications, constituency and settings the last save wins without a warning.
2. Publish and check the destination in a private browser. Portfolio records also feed home and gallery. Unpublish to return to draft. Archive hides an item. Filter by Archived and choose Restore to drafts. Publish separately when ready.
3. Use archive for reversible removal. Deleting a post permanently removes its record and leaves photographs. News, albums and publications set `deleted_at` on deletion. Restore to drafts applies to archived items.

## Photographs and albums

A photo appears on the public site only when it is `approved` **and** something visible uses it: a published entry, album, news item or publication, the active homepage or About section, or the logo in the settings.

Upload only cleared public images. Reuse exact matches and inspect similar ones. Set category and review state (`pending`, `approved` or `rejected`). Supply English and Kannada alt text. In Photo albums enter a title, descriptions and event date. Select photographs in display order and choose a cover from that set. Leave the section empty for gallery use or choose a collection for its photo strip. Check the first and last photos after publishing. See [bulk import](10-CONTENT-AND-MEDIA-IMPORT.md).

## Finish an upcoming project

Open the existing project in its current stage (`proposed`, `approved`, `upcoming` or `in_progress`). Check the completion date and use the completion control. Choose draft or publish in Completed works. Confirm the same record is now `completed`, appears once in Project archive and leaves Upcoming projects. A draft stays off the public works page.
