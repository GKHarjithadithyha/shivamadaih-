# Vercel deployment

## Current status

On 24 December 2026 **nothing is deployed** from this repository, and there is no preview address. The owner still has to give access to the Vercel team.

Nobody has run the steps below yet. They follow Vercel's documentation and the settings in this repository. Write down what differs.

## Project settings

| Setting               | Value                                                                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project name          | `shivamadaiah-portal`                                                                                                                              |
| Framework             | Next.js                                                                                                                                            |
| Root directory        | `portal`                                                                                                                                           |
| Install command       | `npm ci`                                                                                                                                           |
| Build command         | `npm run build`                                                                                                                                    |
| Node.js               | 24.x. The local checks ran on 24.22.1. `package.json` accepts 22 or later and Vercel can follow that instead, so read the version in the build log |
| Deployment protection | Vercel Authentication for **All Deployments**                                                                                                      |
| Domain                | None                                                                                                                                               |

## Variables

Add these five for **Preview only**. Leave Production empty until the release is approved.

| Name                                   | Value                                                                                                            |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Address of the Supabase project                                                                                  |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key                                                                                                  |
| `SUPABASE_SECRET_KEY`                  | A server key made for this release ([replace keys](15-ROLLBACK-AND-RECOVERY.md#replace-keys)). Mark it Sensitive |
| `APP_URL`                              | `https://<preview-address>`, without a slash at the end                                                          |
| `CITIZEN_OTP_REQUIRED`                 | `false`                                                                                                          |

Do not add `DATABASE_URL`, `NODE_ENV` or any SMS name. The owner types the values into Vercel. Never send them by chat, e-mail or Git. See [environment variables](06-ENVIRONMENT-VARIABLES.md).

## Why the first deployment needs care

Vercel makes the first deployment of a new project a **production** deployment. This also happens with `--target=preview`, from another branch, or when the deployment fails ([Vercel documentation](https://vercel.com/docs/deployments/environments)). Importing the repository would therefore publish the portal to production at once.

The steps avoid this. The project starts empty and protected, and a page without code or variables uses up the first deployment. Only then is the portal deployed, as a preview.

## First preview

Run the commands on a computer where you are signed in to the owner's Vercel team. `npx` downloads the Vercel command-line tool.

1. Sign in and create the empty project. Do not import the repository.

   ```sh
   npx vercel login
   npx vercel project create shivamadaiah-portal
   ```

2. In the Vercel dashboard open the project, then Settings, then Deployment Protection. Turn on Vercel Authentication for **All Deployments**. Do not go on without it.
3. **This step needs the owner's approval first**, because Vercel counts it as production. In a new empty folder create `index.html` with one line of plain text. From that folder run:

   ```sh
   npx vercel deploy --project shivamadaiah-portal
   ```

4. Open every address Vercel shows for it in a private window. Each one must stop at the Vercel login. If one opens the page, stop and correct the protection.
5. Enter the project settings and the five variables from the tables above. Choose the preview address now, for example `<chosen-name>.vercel.app`, and use it in `APP_URL`. It must differ from the address Vercel gave the page in step 3.
6. Take a clean copy of the reviewed commit: the extracted handover ZIP or a fresh clone. It must not contain `.env.local`. Go to the folder that **contains** `portal/`, not into `portal/`, and run:

   ```sh
   npx vercel deploy --target=preview --project shivamadaiah-portal
   ```

7. Check in the dashboard that the deployment is marked Preview. Then give it the fixed address:

   ```sh
   npx vercel alias set <deployment-address> <chosen-name>.vercel.app
   ```

8. Add the [Supabase addresses](#supabase-auth-addresses).
9. In a private window open the deployment address and the fixed address with `/`, `/office-access`, `/services`, `/admin/login` and `/api/v1/health`. All must stop at the Vercel login.
10. Sign in to Vercel, open the same pages and work through the [testing checklist](13-TESTING-CHECKLIST.md).

For every later preview repeat steps 6, 7 and 9. A changed variable takes effect only in a new deployment.

## Addresses to hand over

Fill these in only after step 9 has passed.

| Page               | Address                                     |
| ------------------ | ------------------------------------------- |
| Public site        | `https://<preview-address>/`                |
| Staff entrance     | `https://<preview-address>/office-access`   |
| Submit a complaint | `https://<preview-address>/services#submit` |
| Track a complaint  | `https://<preview-address>/services#track`  |

## Supabase Auth addresses

In the Supabase dashboard open Authentication, then URL Configuration, and add these to the redirect addresses. Keep the entries that are already there.

| Address                                                                    | Used by                                              |
| -------------------------------------------------------------------------- | ---------------------------------------------------- |
| `https://<preview-address>/admin/auth/callback`                            | Password reset e-mail                                |
| `https://<preview-address>/admin/auth/callback?next=/admin/reset-password` | Staff invitation e-mail                              |
| `https://<preview-address>/admin/confirm`                                  | Links that carry the sign-in data after the `#` sign |

Supabase compares the whole address, including the part after `?`. When an address is not in the list, the link opens the Site URL instead and shows no error. Both portals then pass an invitation on to the password page. A reset link works only on the portal that sent it, so keep the list complete ([Supabase documentation](https://supabase.com/docs/guides/auth/redirect-urls)). For a preview the single entry `https://<preview-address>/admin/**` covers all three. In production use the exact addresses.

While the preview is protected:

- Sign in to Vercel in the browser **before** you open a link from an e-mail. Otherwise the login page can swallow the data in the link.
- Open a password reset link in the same browser that asked for it.
- An invited staff member also needs access to the protected preview. Test invitations with someone who has it.

## Separate admin portal

The staff panel can also run as a second Vercel project with `admin-portal` as its Root Directory. Its settings, variables and Supabase redirect addresses are in [admin-portal/README.md](../../../admin-portal/README.md). After it works, set `ADMIN_PORTAL_URL` on this project so that `/office-access` forwards there.

## Give the developer access

A member of the Vercel team can open protected deployments. The Hobby plan allows one outside person per account. A Shareable Link lets in anyone who has it, so do not use one for this project. Whether the Hobby plan allows paid client work was **not checked**. The owner should read Vercel's terms and decide on the plan.

## Limits on Vercel

- **Uploads above 4.5 MB fail.** Vercel refuses the request before the app sees it, on every plan ([Vercel documentation](https://vercel.com/docs/functions/limitations)). The app itself allows 10 MB photos and 50 MB PDFs. See [known issues](11-KNOWN-ISSUES.md).
- Vercel replaces `x-forwarded-for` with the visitor's own address, which the request limits rely on. Check this again if another proxy is placed in front.

## Connect GitHub later

Connect Git only after the first preview works.

1. Make sure that Vercel's GitHub app can reach the repository on the account `GKHarjithadithyha`.
2. Connect the repository in the project settings. Before anyone pushes, set the production branch to a name that nobody uses, such as `production`. Otherwise a push to `main` creates a production deployment.
3. The repository is public, so anyone can open a pull request. Keep **Git Fork Protection** on in the project's Security settings. Vercel then deploys a pull request from a fork only after a team member allows it, which protects the variables ([Vercel documentation](https://vercel.com/docs/project-configuration/security-settings)).
4. Copy the branch address from the deployment page. Vercel shortens long names, so do not guess it. Update `APP_URL` and the Supabase addresses if it replaces the fixed address.

On the Hobby plan Vercel builds only commits whose author owns the account. Commits by another developer need a paid plan or the command-line steps above.

## Later production release

Start only after the owner's [written approval](12-REMAINING-TASKS.md).

1. Record a [recovery point](15-ROLLBACK-AND-RECOVERY.md) and the exact commit.
2. Enter the five variables for Production, with the approved `https://` address in `APP_URL`.
3. In Supabase set the Site URL to that address and add the three exact redirect addresses.
4. Build again for Production. The `NEXT_PUBLIC_` values are part of the build, so do not promote a preview.
5. Keep protection on until the domain, sign-in, invitations, data access rules and the complaint journey are checked. Open the site to the public only in the approved time window.
6. Watch the errors and use the [rollback steps](15-ROLLBACK-AND-RECOVERY.md) if a check fails.
