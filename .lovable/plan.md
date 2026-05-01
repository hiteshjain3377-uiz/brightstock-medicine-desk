# Create `docs/accountancy-test-tab-prompt.md`

Single deliverable: write a ready-to-paste prompt for the remixed Accountancy project that rebuilds the **Source Connections** tab (PULL flow, multi-software, multi-branch). Approving this plan writes the file verbatim — no other code changes in this MENUfy project.

## File contents (will be written exactly as below)

````markdown
# Accountancy "Source Connections" Test Tab — Ready-to-Paste Prompt

Copy everything below the line into your **remixed Accountancy project**. This rebuilds the "Accountancy Test" tab inside the store dashboard so it can connect to MENUfy stores (and any other source software you register later — Salon, Hotel, Medicine…) using the **PULL flow**, where the source software issues the API key and Accountancy stores it per branch.

After running this prompt, the flow will be:

1. In Accountancy → store dashboard → **Source Connections** → pick a source software (MENUfy, Salon, …).
2. Paste that source's **Store ID**, **Software ID**, **Base URL**, the source's **anon (publishable) key**, and the **`mfy_live_…` API key** the source generated for this branch.
3. Click **Verify & Save** — Accountancy calls the source's `/menufy-api/verify` (proxied through an edge function so secrets never touch the browser); on success the connection is saved.
4. Click **Pull Now** on any saved branch — Accountancy fetches sales / orders / expenses / cash-register from that branch and shows per-branch and aggregated views.

---

## PROMPT START

Build the **Source Connections** tab for the store dashboard. It implements the PULL flow against any source software that follows the MENUfy add-on integration contract (`/menufy-api/{verify,sales,orders,expenses,cash-register,inventory,customers,staff}`, `Authorization: Bearer mfy_live_…`, plus required `apikey: <source_anon_key>` header).

### 1. Database (use migration tool)

**`source_software_registry`** — HeadAdmin-curated list of supported source softwares.
Columns: `id uuid pk`, `name text`, `slug text unique`, `logo_url text`, `default_base_url text`, `default_permissions text[] default '{sales,orders,expenses,cash_register}'`, `is_active boolean default true`, `display_order int default 0`, timestamps.
RLS: head_admin full CRUD; any authenticated user SELECT where `is_active = true`.
Seed: `('MENUfy','menufy',null,'sales,orders,expenses,cash_register,inventory,customers,staff', true, 0)`.

**`client_source_connections`** — one row per (accountancy_store, source_software, branch).
Columns: `id`, `accountancy_store_id uuid` → accountancy_stores, `source_software_id uuid` → source_software_registry, `source_software_slug text`, `branch_label text`, `source_store_id text`, `source_software_id_external text`, `base_url text`, `source_anon_key_encrypted text`, `api_key_encrypted text`, `api_key_prefix text` (first 16 chars), `granted_permissions text[] default '{}'`, `status text default 'active'` check (`active|error|revoked`), `last_verified_at`, `last_pulled_at`, `last_error text`, timestamps. Unique (`accountancy_store_id`, `source_software_id`, `source_store_id`).
RLS: store_admin CRUD only rows in stores they own; head_admin full read.

**`client_source_pulls`** — audit log.
Columns: `id`, `connection_id` → client_source_connections (cascade), `endpoint text`, `from_date date`, `to_date date`, `http_status int`, `record_count int`, `error text`, `payload jsonb` (truncate >1MB), `created_at`. Same RLS scoping.

Enable realtime on `client_source_connections`.

### 2. Edge functions

**`_shared/source-crypto.ts`** — AES-GCM helpers; key = SHA-256 of `SUPABASE_SERVICE_ROLE_KEY` (override with `SOURCE_KEY_ENCRYPTION_SECRET`). Export `encryptSecret`, `decryptSecret`, `corsHeaders`, `jsonResponse`. Never log raw keys.

**`verify-source-connection`** (POST, `verify_jwt = true`)
Body: `{ source_software_slug, source_store_id, source_software_id_external?, base_url, source_anon_key, api_key, accountancy_store_id, branch_label, granted_permissions? }`.
Steps:
1. Authenticate caller; confirm they own `accountancy_store_id`.
2. Validate `base_url` is `https://` and ends with `/menufy-api` (strip trailing slashes).
3. `GET ${base_url}/verify` with **both** headers `Authorization: Bearer ${api_key}` and `apikey: ${source_anon_key}`.
4. Non-200 → return `{ ok: false, status, error: <body> }` verbatim.
5. On 200: encrypt both keys, upsert into `client_source_connections` (unique on store + software + source_store_id), set `status='active'`, `last_verified_at=now()`, `granted_permissions = response.permissions ?? body.granted_permissions ?? []`, `api_key_prefix = api_key.slice(0,16)`.
6. Return `{ ok: true, connection_id, store_name, permissions }`.

**`source-pull`** (POST, `verify_jwt = true`)
Body: `{ connection_id, endpoint, from_date?, to_date?, query? }`. Allowed endpoints: `verify|sales|orders|expenses|cash-register|inventory|customers|staff`.
Steps: auth + ownership → load connection → decrypt keys → permission check (map `cash-register`↔`cash_register`) → fetch `${base_url}/${endpoint}` with both headers → insert `client_source_pulls` row (truncate payload) → update `last_pulled_at` (or `status='error'` + `last_error`) → return upstream JSON + `http_status`.

Add both to `supabase/config.toml` with `verify_jwt = true`.

### 3. UI — `src/components/store/SourceConnectionsTab.tsx`

Slim minimal styling, token-driven, no serif. Mount inside the existing store dashboard tabs.

- Header: title "Source Connections", subtitle "Connect MENUfy / Salon / Hotel branches to pull their data into Accountancy.", primary button **+ Connect a branch**.
- Stat strip: total / active / errored / last pull time.
- Filter row: software Select (All + every active row in registry) + search by branch_label.
- Connections table: Software (logo+name), Branch label, Source Store ID (truncate + copy), API key prefix, Status badge, Last verified / last pulled, Actions: **Pull Now** (dropdown: All, Sales, Orders, Expenses, Cash register), **Re-verify**, **Edit**, **Revoke**.
- Empty state: "No source connections yet — click Connect a branch."

**Connect dialog fields, in this order:**
1. Source software — Select from `source_software_registry` (default MENUfy).
2. Branch label — required text. "Free text — how you'll recognise it in reports."
3. Source Store ID — required UUID. "Found in MENUfy → My Softwares → Accountancy → key card."
4. Source Software ID — optional UUID. "Future-proofing for multi-software stores."
5. Source Base URL — required, default = registry `default_base_url`, placeholder `https://<project-ref>.supabase.co/functions/v1/menufy-api`. Validate scheme + `/menufy-api` suffix.
6. Source Anon Key — textarea, required. "MENUfy → Project Settings → API → publishable anon key. Safe to share — same key MENUfy ships in its frontend."
7. API Key (`mfy_live_…`) — textarea, required. "Generated in MENUfy → My Softwares → Accountancy → Generate API Key."
8. Granted permissions — checkboxes, default = registry `default_permissions`.

Submit calls `supabase.functions.invoke('verify-source-connection', { body })`. On `ok:false` show upstream error verbatim. On success: toast "Connected ✓", close, refetch.

**Pull Now**: `supabase.functions.invoke('source-pull', { body: { connection_id, endpoint, from_date, to_date } })`. Default range last 30 days. Side sheet with bar chart for `sales`, paginated table for the rest, plus `http_status` + record_count.

**Aggregate view**: button inside the side sheet that loops over every active connection for the current accountancy store, calls `source-pull` for `sales` (last 30 days), sums `gross_revenue`, `tax_collected`, `net_revenue` per date, renders one combined chart + a table grouped by `branch_label`. Proves the multi-branch / multi-software flow.

### 4. Hooks

- `useSourceConnections(accountancyStoreId)` — Supabase select + realtime subscription on `client_source_connections` filtered by store id.
- `useSourcePull(connectionId)` — wraps the edge call + caches last result in React Query.

### 5. Security checklist

- RLS on every new table — store_admin scoped to their accountancy store; head_admin read-all.
- Both edge functions verify JWT and re-check ownership server-side.
- Encrypt both `source_anon_key` and `mfy_live_…` at rest; never return them to the client.
- Never log raw keys — only `api_key_prefix`.
- Validate `base_url` scheme + suffix to prevent SSRF.
- Permission gating both client-side and server-side.

### 6. Acceptance test

1. MENUfy store dashboard → My Softwares → Accountancy → Generate API Key → copy `mfy_live_…`.
2. From the same card copy Store ID + Software ID; copy the project anon key from `src/integrations/supabase/client.ts` (`SUPABASE_PUBLISHABLE_KEY`); base URL = `https://<menufy-project-ref>.supabase.co/functions/v1/menufy-api`.
3. Accountancy → Source Connections → Connect a branch → pick MENUfy → fill all fields → Verify & Save → expect `active` badge + `last_verified_at`.
4. Pull Now → Sales → expect 200 + daily aggregates.
5. Add a second MENUfy branch with a different Store ID + key → both appear; **Aggregate** sums them.
6. Add a Salon entry to `source_software_registry` (slug `salon`, base URL `https://<salon-ref>.supabase.co/functions/v1/menufy-api`) — same form, zero code changes.

## PROMPT END
````

## What this changes in the current MENUfy project

- Adds one file: `docs/accountancy-test-tab-prompt.md`.
- No code, schema, or edge-function changes here.

Approve and I'll switch to build mode and write the file exactly as shown above.