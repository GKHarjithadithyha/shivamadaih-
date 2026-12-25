# Content and media import

`public/gallery/manifest.json` describes 30 WebP photos and three albums. Each full copy has a smaller `-sm.webp` companion. The importer reads only `<id>.webp`. Bundled files are directly accessible static assets. Draft status cannot protect static files or public bucket URLs.

**The public site already shows these 30 photographs from `public/`, so no import is needed to see them.** Import them only when staff must edit them in the admin panel. A published imported album adds no second copy of a bundled photograph. Unpublishing or deleting an imported photograph does not remove the bundled one: take it out of `manifest.json` and deploy again.

## Review before writing

1. Obtain owner approval for the images and target. Check [schema and storage](05-DATABASE-AND-SUPABASE.md), including migration `20261226000300`. Confirm rights and remove sensitive material before any upload.
2. From `portal/` run `npm run import:gallery`. This dry run contacts Supabase and reads existing rows and objects. It writes nothing. Use `npm run import:gallery -- --env-file <file>` to select another private configuration.
3. Check the printed target and every planned operation. Fix missing files, embedded EXIF/XMP/IPTC, unknown categories, invalid IDs, path collisions and blocked albums. Repeat until clear.
4. For local Supabase use `npm run import:gallery -- --apply`. For the approved hosted target use `npm run import:gallery -- --apply --confirm-project <ref>` with its exact reference. Keep the same file selection throughout.
5. Repeat the dry run. Expect reuse and kept albums. Check actual membership and covers after interruptions. Writes are sequential. Existing albums are skipped and matching active hashes reused. Edit existing text in the CMS. Follow [publication steps](08-ADMIN-CMS-GUIDE.md).

| Manifest input                     | New record                                                                           |
| ---------------------------------- | ------------------------------------------------------------------------------------ |
| image id                           | `public-portfolio` object `gallery/<id>.webp`, dimensions, size and SHA-256 in media |
| location, locationKn               | media.location_en, media.location_kn                                                 |
| approved                           | Boolean true gives approved, otherwise pending                                       |
| title, titleKn                     | albums.title_en, albums.title_kn                                                     |
| photos                             | Unique album_media entries in order, first photo as cover                            |
| Work, Inauguration, Public Meeting | development_work, function_inauguration, public_meeting on media and albums          |

## Where each text appears

Every text has an English field ending in `_en` and a Kannada field ending in `_kn`. When one of them is empty, the page shows the other language. Kannada pages start with `/kn`.

| Staff tab                                                                        | Table and fields                                                                                                        | Public page                                                                            |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Website settings                                                                 | `site_settings`: website_name, office_address, office_timings, phone, e-mail, social links, logos, map position         | All pages                                                                              |
| Homepage and About                                                               | `hero_sections`: heading, description, primary_cta_label, secondary_cta_label, photo. The first active row is used      | Home                                                                                   |
| Homepage and About                                                               | `about_sections`: biography, service_journey, vision, two photos. The first active row is used                          | Home, `/about`                                                                         |
| Completed works, Functions and inaugurations, Public meetings, Upcoming projects | `posts`: title, description. Tags: name                                                                                 | `/works`, `/inaugurations`, `/meetings`, `/upcoming`, also home and `/gallery`         |
| Complaints, public story                                                         | `posts`, linked to the case                                                                                             | `/services`                                                                            |
| Media library                                                                    | `media`: alt_text, location                                                                                             | Wherever the photo is used                                                             |
| News                                                                             | `news`: title, description. Date, source and cover have one version                                                     | `/news`, home                                                                          |
| Photo albums                                                                     | `albums`: title, description. The category chooses an extra page                                                        | `/gallery`, home, and `/works`, `/inaugurations` or `/meetings` when a category is set |
| Publications                                                                     | `publications`: title, description, author. Language, cover and PDF have one version                                    | `/publication`, home                                                                   |
| Constituency                                                                     | `constituency_profile`: name, overview, villages_wards, institutions, infrastructure. `constituency_stats`: the figures | `/constituency`, home                                                                  |
| Departments                                                                      | `departments`: name                                                                                                     | `/services`, `/contact`                                                                |
| No staff tab                                                                     | `complaint_categories`: name. Changing the list needs reviewed SQL and the owner's approval                             | `/services`, `/contact`                                                                |

Menus, buttons, headings and messages are not in the CMS. They are in the components as `t("English", "ಕನ್ನಡ")`, and the page names are in [modules/site/pages.ts](../../modules/site/pages.ts). Have a Kannada reader check every change.

## Client material still needed

Request approved English and Kannada captions, event names and dates, 25 missing places and four more precise area labels. Confirm venues and supply originals separately if archival quality is needed. The importer does not populate captions or alt text.

Obtain approved biography, designation, portrait, logo, jurisdiction, office details, department directory and notification channels. Request dated constituency figures with sources, project details, news sources, book metadata, final PDF and download permission. Have the owner review both languages and publication rights before publishing.
