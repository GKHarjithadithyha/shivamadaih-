# Local setup

You need Node.js 22 or later. The recorded run used Node 24.22.1 and npm 11.19.1 on Windows. The package sets no minimum npm version. Run these commands from the repository root.

```powershell
Set-Location portal
node --version
npm --version
npm ci
```

If `.env.local` does not exist, copy `.env.example` to it and fill in [the five required values](06-ENVIRONMENT-VARIABLES.md) privately. Check which Supabase project they point to before you sign in. The local app can write to the hosted project.

```sh
npm run check:env
npm run dev
```

The checker reports `DATABASE_URL` as a problem when only the app is configured. That is expected. Fix anything else it reports.

Open `http://localhost:3000/` for the public site and `http://localhost:3000/office-access` for staff sign-in. Stop the development server with Ctrl+C before you build in the same folder.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

`npm run test:unit` and `npm run test:integration` narrow a failure. `npm start` serves the last build on this computer only. Run `npm run test:concurrency` after any change to the complaint workflow. For checks in the browser see the [testing checklist](13-TESTING-CHECKLIST.md).

## Troubleshooting

| What you see                                                   | What to do                                                                                                                                           |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| The build refuses to run or warns about its mode               | Remove `NODE_ENV` from `.env.local` and the shell. Open a new terminal                                                                               |
| Missing Supabase settings during a build                       | Run from `portal/`. Check both `NEXT_PUBLIC_` names and the secret key, then build again                                                             |
| Turbopack behaves differently                                  | Use the package scripts. Development and build both use `--webpack`                                                                                  |
| Vitest cannot load any test file on Windows                    | Open the folder with a capital drive letter: `D:\`, not `d:\`                                                                                        |
| `DATABASE_UPDATE_REQUIRED`                                     | The database is older than the code. Check the project, then [compare the schema](05-DATABASE-AND-SUPABASE.md). Do not run the full schema again     |
| Port 3000 is busy                                              | Stop your earlier server, or use `npm run dev -- -p 3001`. `APP_URL` and the allowed redirects must match. The browser test scripts expect port 3000 |
| The complaint form asks for a code or says it is not available | `CITIZEN_OTP_REQUIRED` is not exactly `false`. Correct it and restart                                                                                |
| Sign-in works, then "Access denied"                            | The account has no active staff profile or role. A Super Admin can correct that on the Staff page                                                    |
| A password reset link says it has expired                      | Open the link in the same browser that asked for it. Also check the [allowed addresses](14-VERCEL-DEPLOYMENT.md#supabase-auth-addresses)             |
| A photo is missing on the public site                          | The photo must be approved in the Media library, and the item that uses it must be published                                                         |
| An upload fails on Vercel but works locally                    | Vercel refuses requests above 4.5 MB. See [known issues](11-KNOWN-ISSUES.md)                                                                         |
