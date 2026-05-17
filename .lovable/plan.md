# Portable Host Migration System

Make every backend change reproducible on any Supabase project (current host, future host, or a fresh one) via versioned, idempotent SQL files committed to the repo.

## What gets created

```
docs/host-migrations/
  README.md                          ← Run order + instructions
  000_baseline.sql                   ← All schema that exists on host TODAY
  000_baseline_buckets.sql           ← Storage buckets (software-logos, store-logos, bills, employee-faces)
  YYYY-MM-DD_<feature>.sql           ← One file per future change (dated, idempotent)
```

## Baseline (one-time, done now)

Consolidate every past host SQL artifact into a single `000_baseline.sql`:

- Source files scanned: `docs/customer-dues-host-migration.sql`, `docs/customer-dues-bill-records-addendum.sql`, the salon migration prompt, plus any prior `menufy_*` host tables (bill_records, customers, orders, customer_dues, customer_due_ledger, etc.), RPCs (`apply_menufy_customer_due`, etc.), RLS policies, and indexes.
- All statements rewritten to be **idempotent and re-runnable**:
  - `CREATE TABLE IF NOT EXISTS`
  - `ALTER TABLE … ADD COLUMN IF NOT EXISTS`
  - `CREATE OR REPLACE FUNCTION`
  - `DROP POLICY IF EXISTS …; CREATE POLICY …`
  - `DROP TRIGGER IF EXISTS …; CREATE TRIGGER …`
- Separate `000_baseline_buckets.sql` for storage buckets via `INSERT … ON CONFLICT DO NOTHING` on `storage.buckets` + RLS policies on `storage.objects`.

Result: a brand-new Supabase project can be bootstrapped to match the current host by running these two files in order.

## Going-forward workflow (every future backend change)

Whenever you ask for a feature that touches the database, I will:

1. Apply the change on **Lovable Cloud** via the migration tool (auto-syncs this app).
2. Write the **equivalent idempotent SQL** to `docs/host-migrations/YYYY-MM-DD_<feature>.sql`.
3. Append a row to `docs/host-migrations/README.md` (date, file, one-line purpose).
4. End the reply with a **clear callout**:

   > **Run on host Supabase:** `docs/host-migrations/2026-05-18_xyz.sql`

This guarantees that if you ever swap the host project, you just run every file in `README.md` order top-to-bottom and the new project is identical.

## README.md format

```
# Host Supabase Migrations

Run these files in order on any Supabase project to reproduce the host schema.

| # | File | Date | Purpose |
|---|------|------|---------|
| 1 | 000_baseline.sql          | 2026-05-17 | All schema as of baseline |
| 2 | 000_baseline_buckets.sql  | 2026-05-17 | Storage buckets + policies |
| 3 | 2026-05-18_<feature>.sql  | …          | … |
```

## Scope (per your answers)

- ✅ Schema (tables, columns, RLS, functions, triggers, indexes)
- ✅ Storage buckets + their RLS policies
- ❌ Edge functions list (skipped)
- ❌ Seed data (skipped)

## Deliverables in the first implementation pass

1. Create `docs/host-migrations/` folder.
2. Generate `000_baseline.sql` by consolidating existing host SQL files in the repo.
3. Generate `000_baseline_buckets.sql` for the 4 known buckets.
4. Write `README.md` with the table and instructions.
5. Move the two existing loose files (`customer-dues-host-migration.sql`, `customer-dues-bill-records-addendum.sql`) into the new folder as the baseline source-of-truth (or delete after merging — your call; default = delete after merging into baseline).
6. Add a final callout telling you to run both baseline files on a fresh project (no need to re-run on the current host since it's already applied).

## What this changes about my behavior

From this plan onward, I will **never** ship a backend change without also producing a dated host-migration file and the callout. No more "remember to run this SQL" without a permanent file backing it.

## Open detail (low-risk default chosen)

The two existing loose SQL files will be **merged into `000_baseline.sql` and deleted** so there's one source of truth. If you want them kept as historical artifacts instead, say so before approving.
