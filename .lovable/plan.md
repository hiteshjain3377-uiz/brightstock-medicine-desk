# Step 2 — `migrate-menufy-to-host` Edge Function

Goal: one-shot copy of everything in this MENUfy project → new host `anetgvxlfdtyjdtzjmsa`, with table prefix `menufy_`, bucket prefix `menufy-`, and auth emails rewritten to `menufy+<orig>@…` (passwords preserved via password_hash).

Already in place:
- Host schema applied (54 `menufy_*` tables confirmed).
- Secrets here: `HOST_SUPABASE_URL`, `HOST_SERVICE_ROLE_KEY`, `HOST_PUBLISHABLE_KEY`, plus source `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_URL`.

---

## What the function will do (in order)

### 1. Auth users first (so FK rewrites work)
- List all `auth.users` from source via Admin API (paginate 1000/page).
- For each user:
  - Read raw row from `auth.users` via service-role SQL to get `encrypted_password`, `email_confirmed_at`, `phone`, `raw_user_meta_data`, `raw_app_meta_data`, `created_at`.
  - Create on host via `POST /auth/v1/admin/users` with:
    - `email = "menufy+" + original_email`
    - `password_hash = encrypted_password` (preserves login)
    - `email_confirm = true` if originally confirmed
    - copy metadata, store `original_email` and `software = "menufy"` in `app_metadata`.
  - Record `old_id → new_id` in an in-memory map (also persist to a temp `_migration_user_map` table on host so a re-run is resumable).

### 2. Tables (data copy, in FK-safe order)
- Hard-coded ordered list of all 54 tables (parents before children).
- For each `T`:
  - `SELECT *` from source `public.T` in batches of 500 (keyset-paginated by `id` or `created_at`).
  - Rewrite every column that references a user id (build a column list once from the host schema introspection: any column ending `_user_id`, `_by`, `owner_id`, `user_id`, `created_by`, etc., explicit allowlist).
  - POST batch to host REST `…/rest/v1/menufy_T` with `Prefer: resolution=merge-duplicates,return=minimal` so re-runs are idempotent.
- Disable FK checks? Not needed if order is correct. Use upserts on primary key.

### 3. Storage objects
For each source bucket → host bucket:
- `store-logos` → `menufy-store-logos`
- `bills` → `menufy-bills`
- `employee-faces` → `menufy-employee-faces`
- `software-logos` → `menufy-software-logos`

Recursively list, download each object via signed URL (or service role), upload to host with `upsert: true`. Preserve path.

### 4. Verification report
Return JSON:
```
{
  users: { source, copied, failed },
  tables: [{ name, source_rows, host_rows, status }],
  storage: [{ bucket, objects_copied, failed }],
  duration_ms
}
```

---

## Operational details

- **Where it runs**: deployed in *this* (source) project, because it needs source service-role + source storage read access. It pushes outward to host using `HOST_*` secrets.
- **Time limit**: edge functions cap ~150s. To stay safe, function accepts a `phase` body param: `"users" | "tables" | "storage" | "verify"`, and `tables` accepts `from_table` to resume. You call it 3–5 times instead of once.
- **Idempotent**: re-running any phase is safe (upserts + user map table).
- **No code changes elsewhere yet** — this step only adds the function and runs it. App still points at old backend.

---

## Files to add (Step 2 only)

- `supabase/functions/migrate-menufy-to-host/index.ts` — orchestrator + the three phase handlers.
- `supabase/functions/migrate-menufy-to-host/tables.ts` — ordered table list + per-table user-id column map.
- (Nothing in `src/` changes.)

---

## What I need from you

Just reply **"go"** and I will:
1. Generate the function code.
2. Deploy it.
3. Run phase `users`, show you the count.
4. Run phase `tables` (possibly in 2–3 invocations), show diff.
5. Run phase `storage`, show diff.
6. Run phase `verify`, hand you the report.

Then we move to Step 3 (switch `.env` + rewrite code references).
