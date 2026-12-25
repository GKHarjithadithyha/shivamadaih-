# Portal handover · 24 December 2026

The R. Shivamadaiah portal is one web application with three parts:

- the public site in English and Kannada
- the office panel, where staff edit that site
- the complaints desk, where residents send complaints and staff answer them

All three use one Supabase project for data, files and staff sign-in.

**Status: ready to try on a protected preview. Not ready for the public.** The automated checks pass. Nobody has yet used this version signed in as staff, sent a real complaint through it or run it on Vercel. See [what was checked](docs/handover/01-START-HERE.md#evidence-on-24-december-2026).

> DO NOT rerun complete_schema.sql on the existing live database.
>
> DO NOT run the retired backend/schema.sql or admin.sql files. They are no longer in this tree, but Git history still has them.
>
> DO NOT overwrite the existing Supabase project.
>
> DO NOT commit real environment variables.
>
> DO NOT remove authentication or RLS.
>
> DO NOT treat the guest complaint tracking links as public information.

## For the founder

Nothing is online yet, so there is no web address to open. These five decisions move the project forward:

| Decision                         | Why it is needed                                                                                                                                                                                                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approve the first step on Vercel | Vercel publishes the first deployment of a new project as production. [The plan](docs/handover/14-VERCEL-DEPLOYMENT.md#why-the-first-deployment-needs-care) uses up that first deployment with an empty page behind a login. The portal itself then starts as a private preview. |
| Approve one test complaint       | Only a complaint that is really sent proves the whole journey. It stays in the database for good.                                                                                                                                                                                |
| Choose how large files arrive    | Vercel refuses uploads above 4.5 MB. Phone photos and PDFs can be larger. The developer needs a decision before staff and residents can rely on uploads.                                                                                                                         |
| Supply and approve the content   | Biography, office details, departments, photo captions and books are [still missing](docs/handover/10-CONTENT-AND-MEDIA-IMPORT.md#client-material-still-needed).                                                                                                                 |
| Decide who may see the code      | The GitHub repository is public. Keys, personal data and complaints must never be put in it.                                                                                                                                                                                     |

The last approval is the release to the public, after the preview has been tested. [Remaining tasks](docs/handover/12-REMAINING-TASKS.md) shows who does what and how you can tell that it is done.

## For the developer

Begin with [Start here](docs/handover/01-START-HERE.md). Two things are easy to miss:

- The Supabase migrations are switched off in `supabase/config.jsonc`, because the hosted database was updated by hand. Read [why](docs/handover/05-DATABASE-AND-SUPABASE.md#existing-hosted-project) before you switch them on.
- Uploads that work on your computer fail on Vercel when they are above 4.5 MB. See [known issues](docs/handover/11-KNOWN-ISSUES.md).

## Where things are

| Item                  | Place                                                                               |
| --------------------- | ----------------------------------------------------------------------------------- |
| Repository            | [GKHarjithadithyha/shivamadaih-](https://github.com/GKHarjithadithyha/shivamadaih-) |
| Branches              | `main` and `handover/final-integration` hold the same handover                      |
| Application folder    | `portal/`                                                                           |
| Staff sign-in         | `/office-access`                                                                    |
| Submit a complaint    | `/services#submit`, in Kannada `/kn/services#submit`                                |
| Track by private link | `/services#track`, in Kannada `/kn/services#track`                                  |
| Supabase project      | `tohzrgilkuztwgdrplvk`                                                              |
| Vercel                | Not deployed yet. See [the steps](docs/handover/14-VERCEL-DEPLOYMENT.md)            |

## Reading guide

1. [Start here](docs/handover/01-START-HERE.md)
2. [Project overview](docs/handover/02-PROJECT-OVERVIEW.md)
3. [Local setup](docs/handover/03-LOCAL-SETUP.md)
4. [Architecture](docs/handover/04-ARCHITECTURE.md)
5. [Database and Supabase](docs/handover/05-DATABASE-AND-SUPABASE.md)
6. [Environment variables](docs/handover/06-ENVIRONMENT-VARIABLES.md)
7. [API and server actions](docs/handover/07-API-DOCUMENTATION.md)
8. [Admin CMS guide](docs/handover/08-ADMIN-CMS-GUIDE.md)
9. [Complaint workflow](docs/handover/09-COMPLAINT-WORKFLOW.md)
10. [Content and media import](docs/handover/10-CONTENT-AND-MEDIA-IMPORT.md)
11. [Known issues](docs/handover/11-KNOWN-ISSUES.md)
12. [Remaining tasks and owners](docs/handover/12-REMAINING-TASKS.md)
13. [Testing checklist](docs/handover/13-TESTING-CHECKLIST.md)
14. [Vercel deployment](docs/handover/14-VERCEL-DEPLOYMENT.md)
15. [Rollback and recovery](docs/handover/15-ROLLBACK-AND-RECOVERY.md)
16. [Future OTP and SMS](docs/handover/16-OTP-FUTURE-INTEGRATION.md)
