# Phase 12 content inventory and import plan

Date: 2026-12-24. Nothing in this plan has been imported or published. Each import step needs the owner's approval.

## 1. Where the public content comes from

Every public section reads from the Supabase CMS and can be edited in the admin panel. No client text or photo is hard-coded, except the fallbacks listed in section 2.

| Public section | Data | Admin page |
|---|---|---|
| Site name, logo, footer logo, address, office hours, phone, email, social links, map | `site_settings` | Settings |
| Home banner: heading, text, button labels, photo | `hero_sections` | Homepage |
| About: biography, service journey, vision, portrait, son's photo | `about_sections` | Homepage |
| Completed works, upcoming projects, functions and inaugurations, public meetings | `posts`, `post_media`, `post_tags` | Completed works, Upcoming projects, Functions and inaugurations, Public meetings |
| News | `news` | News |
| Gallery | `albums`, `album_media` | Photo albums |
| Publications (with PDF) | `publications` | Publications |
| Constituency profile and figures | `constituency_profile`, `constituency_stats` | Constituency |
| Complaint categories and departments | `complaint_categories`, `departments` (public list through `get_public_departments`) | Departments |
| All photos | `media` (Storage bucket `public-portfolio`) | Media library |

## 2. Content in the code (fallbacks and fixed files)

| Item | Where | Shown when |
|---|---|---|
| Site name "R. Shivamadaiah" / "ಆರ್. ಶಿವಮಾದಯ್ಯ" | `modules/site/queries.ts` | Settings have no name (Kannada name is empty on live) |
| Banner text and button labels, English and Kannada | `components/site/portal.tsx` | No homepage banner is saved (live today) |
| Portrait `public/mla-963.webp` (also 480 and 640 sizes) | Banner, About, link previews | No banner or About photo is saved (live today) |
| Banner background `public/hero.webp`, flag video `public/flags*.mp4`, poster `public/flags.webp` | `components/site/style.css`, `hero-video.tsx` | Always |
| Header mark (landmark icon) | `components/site/portal.tsx` | No logo is saved (live today) |
| Site icon `app/icon.svg` (new) | Browser tab | Always. It is drawn from the same header mark and colours. |
| Interface labels in both languages | Site components | Always (not client content) |

## 3. Rasswanth's photographs, captions and text

- The 7 files in `public/` are the only client assets in either repository. They are the portrait in three sizes, the banner background and the flag video with its poster.
- The reference repository's README says the original archive, private gallery, manuscript and case records are deliberately excluded. The local portfolio starts without private content.
- A search of drive D: found no `private-media` folder and no `gallery.json`. The client archive is not on this computer.
- `backend/import-media.cjs` (from the merge) uploads from `../private-media` to Cloudinary and the reference app's `records` table. That is a different schema from this portal's CMS. Do not run it against this project.
- The reference code holds interface labels only. It has no biography text or photo captions.

**Needed from the owner:** the photo archive, a bilingual caption for each photo, and the biography, service journey and vision text in English and Kannada. Also the office details and the list of departments.

## 4. Live CMS state (read-only count, 2026-12-24)

| Table | Rows | Note |
|---|---|---|
| `site_settings` | 1 | Only the English site name is set. Kannada name, logo, phone, email, address and social links are empty. |
| `hero_sections`, `about_sections` | 0 | The banner and About use the fallbacks in section 2 |
| `constituency_profile` / `constituency_stats` | 1 / 0 | |
| `posts`, `news`, `albums`, `publications` | 0 | Their public pages show the empty-state message |
| `media` | 1 | The owner's screenshot |
| `complaint_categories` | 13 | |
| `departments` | 0 | The complaint form's department list is empty, so it does not show. The Phase 11 report counted the 13 categories as departments; that was wrong. |
| `tags` | 1 | |

## 5. Photo captions, locations and albums

- **Captions:** a photo's English and Kannada caption is saved as its alt text. Screen readers announce it, but it is not printed under the photo. This matches the reference design.
- **Locations:** a project's English and Kannada location is saved and edited in the admin panel. It is not shown on the public site, and the reference design does not show it either. Showing it would be a small design change for the owner to decide.
- **Albums and events:** an album has its own title, description and event date. It is not linked to a function or meeting post, so they are matched by title and date only. A direct link would need a database change, which is not planned.

## 6. Import plan (after approval)

1. The owner approves the content list and supplies the archive and texts in section 3.
2. **Settings:** Kannada name, logo, footer logo, address, office hours, phone, email, social links and map point.
3. **Homepage:** banner photo and text, then About (portrait, biography, journey, vision) in both languages.
4. **Departments:** add the departments that receive complaints.
5. **Media library:** upload the photos in batches. Duplicates are detected and refused. Then add the bilingual captions.
6. **Posts:** create completed works, upcoming projects, functions and meetings as drafts. Attach photos, choose covers and set locations.
7. **Albums, news, publications** (each publication with its PDF), and the **constituency** profile and figures, all as drafts.
8. The owner reviews every draft in the admin preview.
9. Publish in batches after approval, then check each public page in both languages.

Use the admin panel for the import. It validates input, converts photos to WebP, detects duplicates and records every change in the audit log. A one-off bulk import script is possible for a large archive, but only with separate approval.
