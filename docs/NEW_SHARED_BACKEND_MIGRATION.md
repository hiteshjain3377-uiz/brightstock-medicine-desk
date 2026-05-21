# Migrate MENUfy → New Shared Supabase Backend

This is the end-to-end runbook. Follow it top-to-bottom. Anywhere it says
"**YOU**" you do it manually; "**LOVABLE**" means I do it from chat.

Prefix convention in the new project (already baked into the existing
`docs/host-migrations/*.sql`):

- `menufy_*`     — this MENUfy app
- `superadmin_*` — the SuperAdmin Hub
- `addon1_*`     — Addon1
- `expense_*`    — Expense
- `crm_*`        — CRM
- `shared_*`     — only for things truly shared across all softwares

---

## Architecture split (current, intentional — option A)

After Phase 3 cutover the system runs as a **clean two-project split**:

**New Supabase project (`tgvnfnsrmbupoginoyqm`) — DATA**
- All `menufy_*` tables (and `superadmin_*`, `addon1_*`, … as those ship)
- All `menufy-*` storage buckets
- `auth.users` (the only auth source of truth for the frontend)
- Frontend (`src/integrations/supabase/client.ts`) talks directly here for
  reads / writes / auth / storage / realtime.

**Lovable Cloud project (`lbewsqjhemkaifdfwebu`) — COMPUTE**
- All 28 edge functions (Razorpay, OTP, webhooks, add-on integration,
  hierarchy sync, email pipeline, migration helpers, etc.)
- `pgmq` email queues + `pg_cron` ticker that drives `process-email-queue`
- `email_send_log`, `email_send_state`, `suppressed_emails`,
  `email_unsubscribe_tokens` tables (queue / observability only — no
  business data)
- Secrets: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RESEND_API_KEY`,
  `LOVABLE_API_KEY`, plus `NEW_HOST_SUPABASE_URL` +
  `NEW_HOST_SERVICE_ROLE_KEY` so functions can reach the data project.

**How they talk:** every edge function that needs business data builds a
service-role client via `supabase/functions/_shared/host-client.ts`, which
reads `NEW_HOST_*` and points at the new project. The frontend calls
`supabase.functions.invoke(...)` against the Lovable Cloud client
(`src/integrations/supabase/client.ts`); functions then write back to the
new project via the host client.

### Why this is fine (and the chosen end state)

- Lovable's agent is hard-wired to the Lovable Cloud project, so keeping
  functions here preserves the in-chat deploy/edit workflow.
- Email queue + `pg_cron` already work here; moving them would require
  re-verifying the Resend domain on a new subdomain.
- All *business data* (orders, stores, subscriptions, payments, faces,
  bills, hierarchy) already lives on the new project — the goal of
  unifying data across softwares is achieved.
- Cost of the split: two dashboards, ~50–150 ms extra latency on
  function → DB calls, dependency on Lovable Cloud staying enabled.

### Only move functions off Lovable Cloud if

- You are dropping the Lovable subscription, **or**
- A regulatory requirement forbids the cross-project hop, **or**
- You want to eliminate the function-to-DB latency.

If/when that happens, the migration is: copy each
`supabase/functions/<name>/index.ts` to a standalone repo, deploy with the
Supabase CLI on the new project, port every secret, and change every
frontend `supabase.functions.invoke(...)` to use a client pointed at the
new project. Until then, **do not touch the edge functions** — they are
correct as-is.

---

## Phase 0 — One-time setup in the new project (YOU)

1. New Supabase project is already created. ✅
2. Secrets `NEW_HOST_SUPABASE_URL`, `NEW_HOST_SERVICE_ROLE_KEY`,
   `NEW_HOST_PUBLISHABLE_KEY` are already saved in this project. ✅
3. In the **new** project's dashboard → Authentication → Providers:
   - Enable **Email** (no email confirmation if you want auto-login;
     up to you).
   - Enable **Google** (paste your existing Google OAuth client ID + secret;
     same credentials work).
4. (Optional) In the new project's Authentication settings, set
   "Site URL" to your production domain (e.g. `https://menufy.bisionn.in`).

---

## Phase 1 — Create schema in the new project (YOU, in new project's SQL editor)

Run each file from `docs/host-migrations/` **in order, top to bottom**:

```
docs/host-migrations/
├── 000_baseline.sql
├── 000_baseline_buckets.sql
├── 002_dues_audit_log.sql
├── 2026-05-18_local_plan_types.sql
├── 2026-05-18_virtual_wallet.sql
├── 2026-05-18_addon_combo_price.sql
├── 2026-05-18_wallet_module_toggle.sql
├── 2026-05-18_wallet_rpc_v2.sql
├── 2026-05-18_counter_origin_flag.sql
├── 2026-05-18_order_display_link.sql
└── 2026-05-21_menufy_auth_scaffold.sql   ← Phase 4 (run after Phase 3 cutover)
```

Each file is idempotent — safe to re-run. They create the `menufy_*` tables,
storage buckets (`menufy-store-logos`, `menufy-bills`,
`menufy-software-logos`, `menufy-employee-faces`), RLS policies, and DB
functions.

> ⚠️ If you ran an older version of `000_baseline_buckets.sql` that created
> unprefixed buckets (`store-logos`, `bills`, `software-logos`,
> `employee-faces`), re-run the updated file, then open the new project's
> Storage dashboard and **delete those four unprefixed buckets manually**.
> They are not used by anything — the migrator writes only to `menufy-*`.

---

## Phase 2 — Copy data from current Lovable Cloud → new project (YOU, one curl per phase)

The edge function `migrate-to-new-host` has been deployed in this project. It
reads from this project's DB and writes into the new project (via the
`NEW_HOST_*` secrets).

Invoke it three times from any terminal:

```bash
# 1. Copy all table rows
curl -X POST 'https://lbewsqjhemkaifdfwebu.supabase.co/functions/v1/migrate-to-new-host' \
  -H 'content-type: application/json' \
  -d '{"phase":"tables"}'

# If it returns `"partial": true`, re-run with the next cursor:
# -d '{"phase":"tables","from_table":"<value of next_from_table>"}'

# 2. Copy all storage buckets
curl -X POST 'https://lbewsqjhemkaifdfwebu.supabase.co/functions/v1/migrate-to-new-host' \
  -H 'content-type: application/json' \
  -d '{"phase":"storage"}'

# 3. Verify row counts match
curl -X POST 'https://lbewsqjhemkaifdfwebu.supabase.co/functions/v1/migrate-to-new-host' \
  -H 'content-type: application/json' \
  -d '{"phase":"verify"}'
```

The verify call returns `{ mismatches: [...] }`. It must be empty before
proceeding.

---

## Phase 3 — Cutover the MENUfy frontend (LOVABLE)

Once you confirm Phase 2 verified clean, tell me **"data verified, do the
cutover"** and I will:

1. Rewrite `src/integrations/supabase/client.ts` (and the .env values) to
   point at `NEW_HOST_*`.
2. Run a project-wide rename of every `supabase.from("X")` → `supabase.from("menufy_X")` for the 50+ tables in `tables.ts`.
3. Update every edge function that references tables (`razorpay-*`,
   `verify-head-admin-login`, `check-subscription-expiry`, `send-store-otp`,
   `verify-store-otp`, etc.) to use `menufy_*` names.
4. Delete `src/lib/shared-backend.ts` and inline its usages.
5. Re-add runtime secrets in the new project that edge functions need
   (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RESEND_API_KEY`,
   `LOVABLE_API_KEY` is auto-provisioned).

This is the "big-bang" switch — there will be a brief window where you
should not place orders.

---

## Phase 4 — Per-software auth isolation (LOVABLE — scaffold ready)

A single Supabase project has **one** `auth.users` table. To make each
software behave like it has its own user base, the scaffold lives in
**`docs/host-migrations/2026-05-21_menufy_auth_scaffold.sql`** and is
idempotent — run it in the new project's SQL editor after Phase 3.

What it creates:

- `menufy_app_role` enum — values: `head_admin`, `store_admin`, `employee`.
- `menufy_profiles` — 1:1 with `auth.users` for MENUfy members
  (`user_id`, `display_name`, `email`, `store_id`).
- `menufy_user_roles` — many-to-many; the **only** source of truth for
  roles (never store roles on profiles — that's a privilege-escalation
  footgun).
- `public.has_menufy_role(uuid, menufy_app_role)` security-definer function
  (+ `has_menufy_role_for_store` and `is_menufy_member` helpers). Use these
  in every menufy_* RLS policy to avoid recursion.
- `on_auth_user_created_menufy` trigger — auto-creates a
  `menufy_profiles` row when `auth.users` is inserted with
  `raw_user_meta_data->>'app' = 'menufy'`. Signups from other softwares
  are ignored.
- RLS on the two new tables (self-read/update + head_admin-all).

What it intentionally does NOT do:

- Does NOT rewrite existing `menufy_*` table RLS to require a
  `menufy_profiles` row. Today MENUfy login still uses `access_code +
  admin_password` via `verify-head-admin-login`; no rows exist in
  `auth.users` for store admins. Tightening RLS now would lock everyone
  out. That's a separate opt-in migration once admins/employees actually
  sign in through Supabase Auth.

Same pattern for sibling softwares: each gets its own
`superadmin_app_role` / `addon1_app_role` / `expense_app_role` /
`crm_app_role` enum, `*_profiles`, `*_user_roles`, and `has_*_role()`
function. A user signed up in MENUfy cannot read SuperAdmin data unless
an admin also inserts them into `superadmin_profiles` + `superadmin_user_roles`.


---

## Phase 5 — Decommission (YOU, ~2 weeks later)

After 1–2 weeks of stable running on the new backend, you can:

- Disable / delete the current Lovable Cloud project (the old MENUfy DB).
- Delete the old `anetgvxlfdtyjdtzjmsa` shared backend if it's no longer
  used.
- Rotate the `HOST_*` secrets out (we'll only keep `NEW_HOST_*` or rename
  them).

---

## Status checklist

- [x] New Supabase project created
- [x] `NEW_HOST_*` secrets stored
- [x] `migrate-to-new-host` edge function deployed
- [ ] Phase 1 — DDL run on new project
- [ ] Phase 2 — Data copied + verified
- [ ] Phase 3 — Frontend cutover
- [x] Phase 4 — Per-software auth scaffold written (`2026-05-21_menufy_auth_scaffold.sql`)
- [ ] Phase 5 — Old project decommissioned
