# Start here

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

The Supabase project holds the real data. A local copy of the app that is connected to it writes to it too.

The GitHub repository is public. Report a security problem to the owner privately, not in an issue, a commit or a document here.

## Get the code

- **From GitHub:** clone [the repository](https://github.com/GKHarjithadithyha/shivamadaih-). `main` and `handover/final-integration` hold the same handover commit. Make a branch of your own for changes.
- **From the ZIP:** it holds the same files as the handover commit, without the Git history. Make changes in a clone, not in the extracted folder.

Work only in `portal/`. The Python files next to it are retired and stay for reference. The retired `admin/` and `backend/` folders were removed; Git history has them. The staff panel is part of `portal/`, so every Vercel project, including a separate one for staff, uses `portal` as its Root Directory.

## First steps

1. Ask the owner, through a private channel, for: a staff account of your own (the owner invites you from the Staff page), the [five variables](06-ENVIRONMENT-VARIABLES.md), and access to GitHub, Supabase and Vercel. The Super Admin account belongs to the owner. Do not share it or write its details in the repository.
2. Follow [local setup](03-LOCAL-SETUP.md).
3. Read the [database safeguards](05-DATABASE-AND-SUPABASE.md) before any schema work.
4. Before the first real complaint, ask the owner to confirm two release steps: [fresh keys](15-ROLLBACK-AND-RECOVERY.md#replace-keys) and [no registration without an invitation](12-REMAINING-TASKS.md).
5. Work through the [testing checklist](13-TESTING-CHECKLIST.md). It includes one permanent test complaint. That needs the owner's written approval, which has **not** been given.

## Evidence on 24 December 2026

The first seven rows were run on a clean copy of the handover files after `npm ci`, with Node 24.22.1, npm 11.19.1 and Windows.

| Check                                       | Result                                                                                                                                                                                   |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                              | Pass. 0 errors, 1 warning in `postcss.config.mjs`                                                                                                                                        |
| `npm run typecheck`                         | Pass                                                                                                                                                                                     |
| `npm test`                                  | Pass. 149 tests in 20 files, with Unix and with Windows line endings                                                                                                                     |
| `npm run build`                             | Pass with only the [five required variables](06-ENVIRONMENT-VARIABLES.md)                                                                                                                |
| `npm run test:concurrency`                  | Pass. 500 complaints saved at once received different numbers without gaps                                                                                                               |
| 38 page and API requests to the built app   | 12 public pages open in both languages. Staff pages lead to the login. Private APIs answer 401. An unknown address shows "not found" but answers 200 ([known issue](11-KNOWN-ISSUES.md)) |
| Search for secrets in the browser files     | No secret value found                                                                                                                                                                    |
| Public pages in Chrome, 320 to 1440 px wide | Pass on an earlier build of the same day. The complaint form was filled in up to the review step. Nothing was sent                                                                       |
| Signed-in staff work                        | **Not tested**                                                                                                                                                                           |
| A real complaint from start to finish       | **Not tested**. Needs the owner's written approval                                                                                                                                       |
| Camera and gallery on a real phone          | **Not tested**                                                                                                                                                                           |
| Anything on Vercel                          | **Not tested**. [Nothing is deployed](14-VERCEL-DEPLOYMENT.md)                                                                                                                           |

`npm run format:check` lists 27 older files. It is not one of the required checks.

The [remaining tasks](12-REMAINING-TASKS.md) list who does what next.
