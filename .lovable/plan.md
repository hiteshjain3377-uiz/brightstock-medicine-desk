
# Full Migration Plan: MENUfy → New Shared Supabase Backend

Goal: Move 100% of this MENUfy project (DB tables, storage, secrets, edge functions, auth, frontend client) into a brand-new Supabase project (let's call it `SHARED-BACKEND`). That same project will also host SuperAdmin, Addon1, Expense, CRM, etc. Each software keeps its own independent auth even though they share one Supabase project.

---

## Phase 0 — Preparation (you do this manually in Supabase dashboard)

1. **Create the new Supabase project** ("SHARED-BACKEND"). Pick the right region (same as current to avoid latency).
2. Collect from the new project:
   - `PROJECT_URL`
   - `ANON / PUBLISHABLE KEY`
   - `SERVICE_ROLE KEY`
   - `DB connection string` (for psql if needed)
3. In the new project, enable: Email auth, Google OAuth (and any other providers MENUfy currently uses).
4. Decide a **table-prefix convention per software** to keep them isolated in one schema-less world:
   - `menufy_*` (already used pattern in current `migrate-menufy-to-host` script)
   - `superadmin_*`
   - `addon1_*`
   - `expense_*`
   - `crm_*`
   - Shared/global (only if truly shared across all): `shared_*`

This is the cleanest path because Supabase's PostgREST exposes only the `public` schema by default; using separate Postgres schemas per software works but breaks the auto-generated client and the Lovable type generator. Prefix-in-public is the pragmatic choice.

---

## Phase 1 — Schema migration (DDL)

1. Run `docs/host-migrations/000_baseline.sql` against the new project. This recreates every `menufy_*` table.
2. Run `docs/host-migrations/000_baseline_buckets.sql` to create the four storage buckets renamed to `menufy-*`.
3. Run every incremental migration in `docs/host-migrations/` (000 → newest) in order:
   - `002_dues_audit_log.sql`
   - `2026-05-18_addon_combo_price.sql`
   - `2026-05-18_counter_origin_flag.sql`
   - `2026-05-18_local_plan_types.sql`
   - `2026-05-18_order_display_link.sql`
   - `2026-05-18_virtual_wallet.sql`
   - `2026-05-18_wallet_module_toggle.sql`
   - `2026-05-18_wallet_rpc_v2.sql`
4. Recreate all DB functions listed in the project (stamp credit/revert, wallet RPC, slug generators, validators, pgmq queue helpers, etc.).
5. Enable RLS on every `menufy_*` table and recreate the policies. (We'll regenerate them from the current project's policies — you'll get a single migration file to review.)

---

## Phase 2 — Data migration

Use the existing `migrate-menufy-to-host` edge function, which already does this exact job. We point it at the new project by updating its env vars.

1. In the **current (old)** project, set secrets:
   - `HOST_SUPABASE_URL` → new project URL
   - `HOST_SERVICE_ROLE_KEY` → new project service role key
2. Invoke in order:
   - `POST /migrate-menufy-to-host` body `{"phase":"tables"}` — repeat with `from_table` cursor if it partials out at 120s.
   - `POST /migrate-menufy-to-host` body `{"phase":"storage"}` — repeat per bucket if needed.
   - `POST /migrate-menufy-to-host` body `{"phase":"verify"}` — confirms row counts match.
3. Manually spot-check: stores list, latest orders, latest support tickets, head admin settings.

---

## Phase 3 — Storage

The migrator already copies all four buckets:
- `store-logos` → `menufy-store-logos`
- `bills` → `menufy-bills`
- `employee-faces` → `menufy-employee-faces` (private)
- `software-logos` → `menufy-software-logos`

After copy, re-apply storage RLS policies on the new project (public read for the three public buckets; signed-URL-only for `menufy-employee-faces`).

---

## Phase 4 — Edge functions

Two-step:

**4a. Move code.** Copy all edge functions to the new project. Functions to keep (post the integration-cleanup we already discussed, but until you confirm that cleanup, we move everything):
- `verify-head-admin-login`, `get-head-admin-access-code`
- `auth-email-hook`, `send-transactional-email`, `process-email-queue`, `preview-transactional-email`, `handle-email-unsubscribe`, `handle-email-suppression`, `send-notification-email`, `send-store-otp`, `verify-store-otp`
- `razorpay-create-order`, `razorpay-verify-payment`
- `check-subscription-expiry`
- `verify-local-license`
- (Optional now-obsolete: `addon-*`, `menufy-api`, `menufy-webhook-dispatch`, `receive-*`. We'll delete these in a separate cleanup pass per your earlier ask.)

**4b. Refactor table references.** Every function currently calls `from("stores")`, `from("orders")`, etc. After migration these are `menufy_stores`, `menufy_orders`. We'll do a project-wide rename pass:
- All edge function code
- All frontend code (`src/**/*.ts(x)`) — every `supabase.from("X")` becomes `supabase.from("menufy_X")`.

This is a large but mechanical search-replace, scoped to the list of tables in `supabase/functions/migrate-menufy-to-host/tables.ts`.

**4c. Re-add secrets** in the new project:
- `LOVABLE_API_KEY`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RESEND_API_KEY`
- Anything else listed under `<secrets>` (Supabase-managed ones like `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, the publishable/anon/secret-keys are auto-created by the new project — do not re-add).
- The `HOST_*` secrets are no longer needed once we cut over.

---

## Phase 5 — Frontend cutover

1. Update Lovable Cloud connection to point this project at the new Supabase project. (You'll do this once from the Cloud panel; the `.env` and `src/integrations/supabase/client.ts` get regenerated automatically.)
2. Delete `src/lib/shared-backend.ts` (or repurpose it) — the regular `supabase` client now IS the shared backend.
3. Run the table-rename pass on frontend (Phase 4b) so all queries hit `menufy_*`.
4. Update Lovable types: triggered automatically when the migration runs in the new project.

---

## Phase 6 — Per-software auth isolation (single Supabase project, multiple independent auth surfaces)

Supabase has **one** `auth.users` table per project. To give each software its own auth without collisions, we use the standard pattern:

1. Add a `software_scope` enum: `menufy | superadmin | addon1 | expense | crm`.
2. Create one **profile table per software** (you already have `menufy_*` style):
   - `menufy_profiles (user_id uuid PK references auth.users, ...)`
   - `superadmin_profiles (...)`
   - `addon1_profiles (...)`
   - etc.
3. A single user signing up in MENUfy only gets a row in `menufy_profiles`. They cannot access SuperAdmin unless they also have a row in `superadmin_profiles`.
4. Every RLS policy checks BOTH `auth.uid()` AND the corresponding profile table:
   ```
   USING (
     auth.uid() = user_id
     AND EXISTS (SELECT 1 FROM menufy_profiles WHERE user_id = auth.uid())
   )
   ```
5. **Roles per software** use the documented user-roles pattern, but one `*_user_roles` table per software (`menufy_user_roles`, `superadmin_user_roles`, …) so admin in one app ≠ admin in another. Each has its own `has_role()` security-definer function (`menufy_has_role`, `superadmin_has_role`, …).
6. Email templates: customize the auth email template per software using a `?software=menufy` query param on the redirect URL, branded subject lines via `send-transactional-email`.
7. OAuth: shared Google client is fine; the redirect URL identifies the software (`/auth/callback?software=menufy`).

Net result: same Supabase `auth.users` table, but each software behaves like it has its own user base because rows in one software's profile table are invisible to others' RLS.

---

## Phase 7 — Cleanup & verification

1. Run the verify phase one more time end-to-end.
2. Smoke-test critical flows: store login, head-admin login, place order, generate bill, send transactional email, Razorpay checkout, OTP send/verify.
3. After 1–2 weeks of stable running, decommission the old project.

---

## Risks / things to confirm before I write the implementation prompts

1. **You will execute Phases 0, 1, 2 manually** (creating the new Supabase project, running migrations, invoking the migrator). I cannot create a Supabase project for you. Confirm.
2. **Approve table-prefix-in-public approach** vs. separate Postgres schemas per software. (I strongly recommend prefix-in-public — separate schemas break the Lovable type pipeline.)
3. **Auth provider list** for the new project: just Email + Google, or do you also want Apple/Phone?
4. **Cutover style**: Big-bang (switch all users in one go, brief downtime) or dual-write (run both projects in parallel for a few days)? Big-bang is much simpler given the size.
5. **Integration-layer cleanup** (the `addon-*` / `menufy-api` / `menufy-webhook-dispatch` functions and `store_addon_connections` / `installed_addons` tables we discussed last turn): do that BEFORE or AFTER the migration? Doing it before reduces the surface area we have to migrate.

Once you confirm these five, I'll turn this into a numbered, copy-paste-able sequence of prompts (one per Lovable session: "rename tables", "rewire client", "rebuild RLS", etc.) and the SQL migration bundle for the new project.
