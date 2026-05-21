## Goal
Copy every row from this project's database tables and every file from its storage buckets into the **new host** Supabase project, then verify nothing was lost.

## What we already have
The edge function `migrate-to-new-host` is already deployed and wired to the right secrets:
- Source: `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (current project)
- Destination: `NEW_HOST_SUPABASE_URL` + `NEW_HOST_SERVICE_ROLE_KEY` (new host)

It knows about **57 tables** (parents → children order to respect FKs on the host side) and **4 storage buckets**:
- `store-logos` → `menufy-store-logos`
- `bills` → `menufy-bills`
- `employee-faces` → `menufy-employee-faces` (private)
- `software-logos` → `menufy-software-logos`

On the host side, tables are written as `menufy_<name>` and rows are upserted by `id`, so the migration is **idempotent** — safe to re-run, safe to resume.

## Migration plan

### Step 1 — Pre-flight checks
1. Confirm the host migrations (already in `docs/host-migrations/`) have all been run on the new host so every `menufy_*` table + RLS + triggers exist. Without them, inserts fail with "relation does not exist" or RLS errors.
2. Quickly hit the function in `verify` mode first to see baseline row counts on both sides.

### Step 2 — Copy all tables
Call `migrate-to-new-host` with `{ "phase": "tables" }`.

- The function streams 500 rows at a time, upserting on `id`.
- It has a 120-second self-stop. If it returns `partial: true` with a `next_from_table`, call it again with `{ "phase": "tables", "from_table": "<that name>" }` until it finishes without `partial`.
- Any per-table error is reported in `results[]` so we can re-run just the failing one with `from_table`.

### Step 3 — Copy all storage buckets
Call `migrate-to-new-host` with `{ "phase": "storage" }`.

- Walks every bucket recursively, downloads each file from source, uploads to host with `upsert: true` (so re-running won't duplicate).
- Creates the destination bucket if missing (private only for `employee-faces`).
- If any single bucket is huge and times out, re-run with `{ "phase": "storage", "bucket": "<name>" }` to do one bucket at a time.

### Step 4 — Verify
Call `migrate-to-new-host` with `{ "phase": "verify" }`.

- Returns a row-count comparison `source` vs `host` for every table plus a `mismatches[]` list. We re-run table copy for any mismatch (`from_table` cursor).

### Step 5 — Spot checks
- Open the new host's Database view and confirm a few `menufy_stores`, `menufy_orders`, `menufy_order_items` rows look right.
- Open new host Storage and confirm `menufy-store-logos` etc. have files.

## What is NOT migrated (and why)
- **Auth users (`auth.users`)** — the old project has 0 signups, so nothing to move. The new host already has its own `menufy_*` custom-auth tables via the auth scaffold migration.
- **Database functions / triggers / RLS** — already created on the host by the `docs/host-migrations/*.sql` files you've already run.
- **Edge functions / secrets** — these belong to the current project and stay; the new host is purely a data backend.

## How I'll run it (technical)
For each step I'll use the edge-function tester:
```
POST /functions/v1/migrate-to-new-host
body: { "phase": "tables" }     → repeat with from_table until done
body: { "phase": "storage" }    → optionally per-bucket
body: { "phase": "verify" }     → must show empty mismatches[]
```
Then I'll paste the verify output back to you so you can confirm before we cut anything over.

## Risks / things to watch
- If a host table is missing a column the source has, the upsert will fail for that table only — fix is a small schema patch migration on the host, then re-run with `from_table`.
- If a host table has stricter NOT NULL / CHECK constraints than the source, some rows may be rejected; surfaced in the per-table error.
- Storage bucket size: very large buckets may need multiple `storage` calls; the upsert flag makes that safe.