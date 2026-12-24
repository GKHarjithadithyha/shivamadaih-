# Manual Supabase deployment checklist (new, empty project only)

**Do not run this on the existing project `tohzrgilkuztwgdrplvk`.** That project already has its tables, data and buckets. Running `complete_schema.sql` or `npx supabase db push` there can fail part-way or damage it. For the existing project read `../handover/05-DATABASE-AND-SUPABASE.md`.

This checklist is for a new, empty project, for example a separate staging database. It was written for the first nine migrations. Nine more have been added since, so take the version numbers for `migration repair` from `supabase/migrations/`.

## Before

- [ ] Use the new project's own secret key and database password. Put them only in `.env.local`.
- [ ] Download the CA certificate (**Database Settings → SSL Configuration**) to `certs/supabase-ca.crt`.
- [ ] Turn on **Enforce SSL on incoming connections**.
- [ ] Disable public sign-up (**Authentication → Sign In / Providers**).
- [ ] Confirm the project has no application tables yet.

## Schema

- [ ] Run all of `supabase/complete_schema.sql` once in the **SQL Editor**. It is one transaction.
- [ ] Record migration history:

```sh
npx supabase link --project-ref <new-project-ref>
npx supabase migration repair --status applied 20261223000100 20261223000200 20261223000300 20261223000400 20261223000500 20261223000600 20261223000700 20261223000800 20261224000100
npx supabase migration list
```

(Alternative to both steps: set `db.migrations.enabled` to `true` in `supabase/config.jsonc`, run `npx supabase db push`, and set it back to `false` before you commit.)

## Storage

- [ ] `npm run setup:storage` (dry run: lists missing buckets; exits with code 1 while any are missing).
- [ ] `npm run setup:storage -- --apply` (creates 4 public and 3 private buckets).
- [ ] Check in the dashboard that no other policies exist on `storage.objects`.

## Verify

- [ ] Run each query in `supabase/verification.sql` separately and compare with its comment.
- [ ] Create the first super admin (`setup-instructions.md`).
- [ ] Sign in as an officer and confirm another officer's case is not visible.
- [ ] `npm run verify:supabase` reports no FAIL.
- [ ] Regenerate types: `npx supabase gen types typescript --linked > types/database.ts`.
