## Problem

`docs/host-migrations/000_baseline_buckets.sql` creates buckets named `store-logos`, `bills`, `software-logos`, `employee-faces` (no prefix). But:

- The `migrate-to-new-host` edge function copies into `menufy-store-logos`, `menufy-bills`, `menufy-software-logos`, `menufy-employee-faces` (see `BUCKETS` mapping in `supabase/functions/migrate-to-new-host/tables.ts`).
- The old SharedBackend project you previously migrated to uses the same `menufy-*` convention (your screenshot confirms it), so other softwares (`addon1-*`, `salon-*`, etc.) stay isolated.

The new project right now has unprefixed buckets, which breaks the migrator and pollutes the shared namespace.

## Fix

Rewrite `docs/host-migrations/000_baseline_buckets.sql` so it:

1. Creates the four buckets with the `menufy-` prefix:
   - `menufy-store-logos` (public)
   - `menufy-bills` (public)
   - `menufy-software-logos` (public)
   - `menufy-employee-faces` (private)
2. Creates matching storage RLS policies using the new bucket names (public read + public write for the three public buckets, authenticated read/write for `menufy-employee-faces`).
3. Stays idempotent (`ON CONFLICT DO NOTHING`, `DROP POLICY IF EXISTS` then `CREATE POLICY`).

I'll also drop the four unprefixed buckets you already created in the new project, in the same file, guarded so it only runs if they're empty (so re-running on the old shared project is safe — those buckets don't exist there).

Actually safer: I will **not** auto-drop. Instead the file will just create the `menufy-*` ones, and I'll add a short comment at the top telling you to manually delete the unprefixed `store-logos` / `bills` / `software-logos` / `employee-faces` buckets from the new project's dashboard since they were created by the previous (wrong) version of this file.

## What you'll do after I write the file

1. Re-run `docs/host-migrations/000_baseline_buckets.sql` on the new project — creates the `menufy-*` buckets + policies.
2. In the new project's Storage UI, delete the four unprefixed buckets (`store-logos`, `bills`, `software-logos`, `employee-faces`).
3. Re-run Phase 2 step 2 (`{"phase":"storage"}` curl) — files now land in `menufy-*`.
4. Continue with verify.

## Frontend impact (Phase 3 — later, not now)

When we do the cutover, every `supabase.storage.from("store-logos" | "bills" | "software-logos" | "employee-faces")` in the codebase must be renamed to the `menufy-` prefix. That's already on the Phase 3 checklist in the runbook; I'll handle it then. No frontend changes in this step.

## Files I'll touch

- Rewrite: `docs/host-migrations/000_baseline_buckets.sql`
- Update: `docs/NEW_SHARED_BACKEND_MIGRATION.md` — small note in Phase 1 about deleting the stale unprefixed buckets if you ran the old version of the file.

No code or edge-function changes in this step.
