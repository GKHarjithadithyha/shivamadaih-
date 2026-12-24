# Rollback and recovery

## Code and hosting

Pause affected writes. Record the revision, deployment target, configuration names and last successful schema change. Preserve logs without tokens or personal data. Identify a previously tested revision compatible with the database. Prepare a reviewed revert or rebuild that revision. Run [checks](13-TESTING-CHECKLIST.md) before switching traffic. Avoid resetting a shared branch.

On Vercel, confirm project and environment. Restore the previous known-good deployment for that environment if the account supports it. Otherwise redeploy the known-good revision with matching settings under [deployment controls](14-VERCEL-DEPLOYMENT.md). Keep protection enabled. If there is no earlier deployment, restrict access and return to local testing. Hosting rollback behaviour is **Not verified**. A code rollback does not undo database or Storage changes.

## Phase 13B database recovery

**Dropping the new columns permanently destroys album categories and both photo locations.** Prefer a compatible forward fix. Obtain owner approval, stop writes, take a database backup and preserve Storage objects separately. Export `albums.category` and `media.location_en` and `media.location_kn` with row IDs. Test restoration on a disposable copy.

1. Read the final **Manual rollback** comment in [phase13b_live.sql](../../supabase/apply/phase13b_live.sql). Extract only its transaction from `begin` through schema reload and `commit`. Running the whole file executes the forward change.
2. Review the replacement `save_album` signature and column drops with the matching older app. Keep the nested rollback for `20261226000200` commented unless records prove that migration was absent before first use. If unknown, leave it commented. That section removes the active media uniqueness index and restores earlier complaint numbering logic.
3. Rehearse, then have the owner execute the reviewed transaction against the confirmed project. Compare [schema and history](05-DATABASE-AND-SUPABASE.md) to the intended version. Check album editing, numbering, duplicate handling, access controls and tracking before resuming. If recovery fails, preserve the current state and restore the backup to a separate target for validation.

## Replace keys

The owner replaces the Supabase server key and the database password before the first real complaint, and at once if anyone else may have seen them. List every place that uses them, privately. Create the new server key, update server and tooling secrets, rebuild or restart those places and revoke the old key promptly. Reset the database password and replace connection strings including `DATABASE_URL`. Check that the new values work and the old ones fail. Review access logs for unexpected activity.

Changing the signing secret cancels every prior guest link. It also invalidates signed citizen cookies and keyed tracking checks. Rolling code back cannot recover them. Never go back to an old key. If cases exist, arrange private identity checks with the owner before providing assistance.

## Lost access

Use `/admin/forgot-password` and check [redirects](14-VERCEL-DEPLOYMENT.md) for expired or misdirected links. If login succeeds but access fails, ask an authorised administrator to check the active profile and role. If the only Super Admin is locked out, the project owner must recover Auth access through Supabase and verify the existing profile mapping. Escalate lost project ownership through provider account recovery. Keep RLS and authentication enabled.
