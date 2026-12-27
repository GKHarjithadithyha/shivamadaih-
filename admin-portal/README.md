# Admin portal

The staff panel as its own deployment. It uses the same Supabase project, accounts, roles, storage and data as the public site in [`../portal`](../portal). It needs no migration.

`/` opens the sign-in page, or the dashboard for a signed-in staff member. The public pages and the citizen complaint routes are not part of this deployment.

## Where the code is

**Edit the panel in `../portal`, not here.** Before each `dev`, `build`, `typecheck` and `lint`, [`scripts/sync.mjs`](scripts/sync.mjs) copies the admin source from `portal/` into this folder. The copies are ignored by git and replaced on every run.

| Copied from `portal/`                                      | Kept here                                         |
| ---------------------------------------------------------- | ------------------------------------------------- |
| `app/admin`, `app/api/v1/admin`, `app/api/v1/health`       | `package.json`, `package-lock.json`               |
| `app/icon.svg`, `components/admin`, `config`, `constants`  | `next.config.mjs`, `tsconfig.json`, `vercel.json` |
| `lib`, `modules` (not `modules/site`), `types`, `proxy.ts` | `.env.example`, `.gitignore`, `scripts/`          |
| `eslint.config.mjs`                                        |                                                   |

[`scripts/check-routes.mjs`](scripts/check-routes.mjs) runs after every build. It fails the build if a public route gets in, or if the sign-in page or the request proxy is missing.

If `portal/` starts using a new package in admin code, add it to `package.json` here too. The build fails until you do.

## Run on this computer

1. Copy `.env.example` to `.env.local` and fill it in. Set `APP_URL=http://localhost:3001`.
2. `npm ci`
3. `npm run dev`, or `npm run build` and then `npm start`.
4. Open `http://localhost:3001`.

The dev server works on a copy. After you change a file in `portal/`, run `npm run sync` in a second terminal.

## Deploy on Vercel

Create a new project from this repository.

| Setting                                                       | Value                                   |
| ------------------------------------------------------------- | --------------------------------------- |
| Root Directory                                                | `admin-portal`                          |
| Include files outside of the Root Directory in the Build Step | **On** (Vercel's default). Required     |
| Framework Preset                                              | Next.js                                 |
| Install, Build and Output settings                            | Leave the overrides off (`vercel.json`) |
| Node.js version                                               | 24.x (22 or newer)                      |

### Variables

| Name                                   | Secret  | Value                                                            |
| -------------------------------------- | ------- | ---------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | No      | Same as the public site                                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | No      | Same as the public site                                          |
| `SUPABASE_SECRET_KEY`                  | **Yes** | Same as the public site. Server only                             |
| `APP_URL`                              | No      | Address of **this** admin deployment, without a slash at the end |
| `CITIZEN_OTP_REQUIRED`                 | No      | Same as the public site (`false` for this release)               |
| `PUBLIC_SITE_URL`                      | No      | Address of the public site, for the "Public website" links       |

If you do not know the admin address before the first deployment, deploy, then set `APP_URL` and deploy again. A changed variable takes effect only in a new deployment.

If the public site has SMS variables (`TWILIO_*` or `SMS_WEBHOOK_*`) with `CITIZEN_OTP_REQUIRED` other than `false`, add them here too: the panel sends the status messages.

### Supabase redirect addresses

In Supabase open Authentication, then URL Configuration, and **add** these to the redirect addresses. Keep the existing entries and leave the Site URL as it is.

```text
https://<admin-address>/admin/auth/callback
https://<admin-address>/admin/auth/callback?next=/admin/reset-password
https://<admin-address>/admin/confirm
```

Without them, password reset and invitation links open the Site URL instead, and show no error.

The links use the `APP_URL` of the deployment that sends them. Set it to `https://<admin-address>` here, and send invitations from this portal.

## Connect the public site

When the admin portal works, set `ADMIN_PORTAL_URL=https://<admin-address>` on the **public** Vercel project and deploy it again. Its `/office-access` address then forwards to this deployment. Until then it opens the public site's own `/admin/login`, as before.

## How published content reaches the public site

Both deployments read the same database and storage. The public pages are rendered on each request, and an open page fetches again every 60 seconds and when it becomes visible. No cache has to be cleared across deployments.

## Limits

- Vercel refuses uploads above 4.5 MB before the app sees them. This is the same on the public deployment.
- Sign-in cookies belong to one address, so staff sign in again on the admin address.
- A push to the repository builds both Vercel projects.
