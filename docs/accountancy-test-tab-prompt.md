# Accountancy "Source Connections" Test Tab — Ready-to-Paste Prompt (v2)

> **v2 correction:** The Accountancy add-on **issues** the API key. SALEzy (and Salonfy / Hotelfy / Medicine…) only **stores the hash** of the key the operator pastes into its existing **Connect Ledger** dialog. Accountancy then **PULLS** data from each source's `/SALEzy-api/*` endpoints using that key. No code changes are required on the source-software side — only this Accountancy project changes.

Copy everything below the line into your **remixed Accountancy project** chat. After it runs, the flow will be:

1. Accountancy → store dashboard → **Source Connections** → **+ Connect a branch**.
2. Pick a source software (SALEzy, Salonfy, Hotelfy, Medicine…) — list comes from the HeadAdmin-managed `source_software_registry` table inside Accountancy.
3. Enter that source's **Store ID**, **Software ID**, **Base URL**, branch label, and the permissions to grant.
4. Submit → Accountancy generates a `mfy_live_…` key, stores **only its SHA-256 hash + prefix + last4**, and reveals the raw key **once**.
5. Operator copies the key, opens SALEzy → Connect Ledger dialog → pastes it → Save (SALEzy hashes it into `store_addon_connections.api_key_hash` — that flow already exists, no SALEzy changes needed).
6. Operator pastes the key back into Accountancy's "Verify" box once → Accountancy proxies `GET ${base_url}/verify` → status flips to **active**.
7. **Pull Now → Sales / Orders / Expenses / Cash register** — operator pastes the key once per browser session (cached in `sessionStorage`); Accountancy proxies the call to `${base_url}/${endpoint}` with `Authorization: Bearer <key>`.

---

## PROMPT START

Build the **Source Connections** tab inside the Accountancy store dashboard. The Accountancy add-on is the **issuer** of API keys; source softwares (SALEzy, Salonfy, Hotelfy, Medicine, etc.) only store the hash. After issuance, Accountancy PULLS data from each source's `/SALEzy-api/{verify,sales,orders,expenses,cash-register,inventory,customers,staff}` endpoints using `Authorization: Bearer mfy_live_…`.

### 1. Database (use the migration tool)

**`source_software_registry`** — HeadAdmin-curated list of source softwares Accountancy can connect to.
Columns: `id uuid pk default gen_random_uuid()`, `name text not null`, `slug text unique not null`, `logo_url text`, `default_base_url text`, `default_permissions text[] not null default '{sales,orders,expenses,cash_register}'`, `is_active boolean not null default true`, `display_order int not null default 0`, `created_at`, `updated_at`.
RLS: head_admin full CRUD; any authenticated user `SELECT` where `is_active = true`.
Seed rows: SALEzy (slug `SALEzy`), Salonfy (`salonfy`), Hotelfy (`hotelfy`), Medicine (`medicine`) — `default_base_url` left null for the non-SALEzy ones; HeadAdmin fills them in later.

**`client_source_connections`** — one row per (accountancy_store, source_software, source_store_id).
Columns: `id`, `accountancy_store_id uuid` → accountancy_stores (cascade), `source_software_id uuid` → source_software_registry, `source_software_slug text not null`, `branch_label text not null`, `source_store_id text not null`, `source_software_id_external text`, `base_url text not null`, `api_key_hash text not null`, `api_key_prefix text not null` (first 16 chars, for UI), `api_key_last4 text not null`, `granted_permissions text[] not null default '{}'`, `status text not null default 'active' check (status in ('active','error','revoked'))`, `last_verified_at timestamptz`, `last_pulled_at timestamptz`, `last_error text`, `created_at`, `updated_at`. Unique (`accountancy_store_id`, `source_software_id`, `source_store_id`).
**The raw key is never stored.** Only the hash + prefix/last4 for display.
RLS: store_admin CRUD only on rows where `accountancy_store_id` is a store they own; head_admin full read.

**`client_source_pulls`** — audit log.
Columns: `id`, `connection_id` → client_source_connections (cascade), `endpoint text`, `from_date date`, `to_date date`, `http_status int`, `record_count int`, `error text`, `payload jsonb` (truncate >256 KB), `created_at`. Same RLS scoping as the parent connection.

Enable realtime on `client_source_connections` so the table refreshes when status changes.

### 2. Edge functions (Accountancy side only — no source-side changes)

**`_shared/key-utils.ts`** — exports:
- `generateApiKey()` → `'mfy_live_' + base64url(crypto.getRandomValues(new Uint8Array(36)))` (yields ~48-char suffix).
- `sha256Hex(input: string)` → hex SHA-256.
- `corsHeaders` (allow `authorization, x-client-info, apikey, content-type`).
- `jsonResponse(body, status?)` helper.

**`issue-source-key`** (POST, `verify_jwt = true`)
Body:
```json
{
  "accountancy_store_id": "uuid",
  "source_software_slug": "SALEzy",
  "branch_label": "Andheri Branch",
  "source_store_id": "uuid-from-source",
  "source_software_id_external": "uuid-from-source",
  "base_url": "https://<source-ref>.supabase.co/functions/v1/SALEzy-api",
  "granted_permissions": ["sales","orders","expenses","cash_register"]
}
```
Steps:
1. Validate JWT, derive `auth.uid()`; confirm caller owns `accountancy_store_id`.
2. Validate `base_url` starts with `https://` and ends with `/SALEzy-api` (strip trailing slashes).
3. Look up `source_software_registry` row by slug → must exist and be active. Use it for `source_software_id`.
4. `apiKey = generateApiKey()`; `hash = sha256Hex(apiKey)`.
5. Upsert into `client_source_connections` (unique on store + software + source_store_id) with `api_key_hash = hash`, `api_key_prefix = apiKey.slice(0,16)`, `api_key_last4 = apiKey.slice(-4)`, `status='active'`, `granted_permissions`, `last_verified_at = null`.
6. Return `{ ok: true, connection_id, api_key: apiKey }` — **this is the only time the raw key leaves the server**. Never log it.

**`verify-source-connection`** (POST, `verify_jwt = true`)
Body: `{ connection_id, api_key }`.
Steps:
1. Auth + ownership check on the connection.
2. Re-hash `api_key` and confirm it matches `api_key_hash` (constant-time compare). If not, return `{ ok:false, error:'Key does not match this connection' }`.
3. `GET ${base_url}/verify` with header `Authorization: Bearer ${api_key}`. (No second `apikey` header is needed — SALEzy's `SALEzy-api` function deploys with `verify_jwt = false`.)
4. On non-200: update `status='error'`, `last_error = body`; return `{ ok:false, status, error }` verbatim.
5. On 200: update `status='active'`, `last_verified_at = now()`, `last_error = null`. Return `{ ok:true, store_name, permissions, connected_at }` from upstream.

**`source-pull`** (POST, `verify_jwt = true`)
Body: `{ connection_id, endpoint, from_date?, to_date?, query?, api_key }`.
Allowed `endpoint`: `verify | sales | orders | expenses | cash-register | inventory | customers | staff`.
Steps:
1. Auth + ownership on connection.
2. Re-hash `api_key`, constant-time match against `api_key_hash`. Reject mismatches.
3. Permission check — map dashes to underscores (`cash-register` → `cash_register`); reject if not in `granted_permissions`.
4. Build URL: `${base_url}/${endpoint}` + optional `?from_date&to_date&...query` querystring.
5. `fetch` with `Authorization: Bearer ${api_key}`; capture `status`, parsed JSON.
6. Insert `client_source_pulls` row (truncate `payload` if >256 KB → `{ truncated: true, sample: <first item> }`); update `last_pulled_at` on success or `status='error', last_error` on failure.
7. Return `{ ok: status<400, http_status: status, data: <upstream JSON> }`.

Add all three function names to `supabase/config.toml`:
```toml
[functions.issue-source-key]
verify_jwt = true

[functions.verify-source-connection]
verify_jwt = true

[functions.source-pull]
verify_jwt = true
```

### 3. UI — `src/components/store/SourceConnectionsTab.tsx`

Slim, token-driven, no serif. Mount inside the existing store dashboard tabs.

**Header strip:** title "Source Connections", subtitle "Issue a key for any branch of SALEzy / Salonfy / Hotelfy / Medicine and pull its data into Accountancy.", primary button **+ Connect a branch**.

**Stat tiles:** Total connections / Active / Errored / Last pull (relative time).

**Filter row:** Software `<Select>` (All + every `is_active` row in `source_software_registry`) + free-text search on `branch_label` + status filter.

**Connections table** columns: Software (logo + name), Branch, Source Store ID (truncate to 8 chars + copy button), Key (`prefix…last4`), Status badge, Last verified, Last pulled, Actions dropdown (**Pull Now**, **Re-verify**, **Reissue key**, **Revoke**).

**Empty state:** "No source connections yet — click Connect a branch."

#### Connect-a-branch dialog (issuance flow, two steps)

**Step 1 — form fields, in order:**
1. Source software — `<Select>` from registry (default = SALEzy).
2. Branch label — required text. "Free text — how you'll recognise it in reports."
3. Source Store ID — required UUID. "From the source software's Connect dialog → Store ID."
4. Source Software ID — optional UUID. "From the same dialog → Software ID."
5. Source Base URL — required, default = registry `default_base_url`. Placeholder `https://<project-ref>.supabase.co/functions/v1/SALEzy-api`. Validate scheme + `/SALEzy-api` suffix client-side.
6. Granted permissions — checkboxes pre-checked from registry `default_permissions`.
7. Submit → `supabase.functions.invoke('issue-source-key', { body })`.

**Step 2 — one-time key reveal:**
- Headline: "Connection created. Copy this key now — we won't show it again."
- Monospace box containing the `mfy_live_…` key + Copy button + "Hide" toggle.
- Helper card with numbered steps:
  > 1. Open the source software (e.g. SALEzy) → **Store dashboard → My Softwares → Accountancy → Connect**.
  > 2. Paste this key into the **API Key from Ledger** field. Click **Save**.
  > 3. Come back here, paste the same key into the verify box below, and click **Verify**.
- Verify input + **Verify** button → calls `verify-source-connection` with `{ connection_id, api_key }`. On success: green check, status pill flips to `active`, `last_verified_at` shown, dialog closes after a 1.5 s delay. On failure: show upstream error verbatim, keep dialog open.

#### Pull Now flow (per row)

- Dropdown items: Sales, Orders, Expenses, Cash register, Inventory, Customers, Staff.
- Opens a side sheet. If the key for this `connection_id` is not in `sessionStorage`, show a single-field "Paste API key for this session" input first (with a tiny lock icon and "Cleared when you close the tab" hint). Otherwise reuse it.
- Date range picker (default last 30 days, hidden for endpoints that don't use it).
- Calls `source-pull` with `{ connection_id, endpoint, from_date, to_date, api_key }`.
- Render:
  - **Sales** → bar chart of `gross_revenue` by date + KPI tiles for totals (orders / gross / tax / discount / net).
  - All others → paginated `<Table>` of the returned rows.
  - Always show `http_status` + `record_count` in the sheet footer plus a "View raw JSON" collapsible.

#### Aggregate view

Button **"Aggregate across all branches"** above the table. Opens a sheet that:
1. Lists every `active` connection for the current accountancy store.
2. For each connection where the session has a cached key, calls `source-pull` (`endpoint=sales`, last 30 days) in parallel.
3. For connections without a cached key, shows a row "Paste key to include" with an inline input.
4. Sums `gross_revenue`, `tax_collected`, `discount_given`, `net_revenue` per date across all included connections; renders one combined bar chart and a per-branch breakdown table.

This proves the multi-branch / multi-software fan-out works.

### 4. Hooks

- `useSourceSoftwares()` — `SELECT * FROM source_software_registry WHERE is_active ORDER BY display_order`.
- `useSourceConnections(accountancyStoreId)` — Supabase select + realtime subscription on `client_source_connections` filtered by store id.
- `useSessionApiKey(connectionId)` — get/set `sessionStorage[`accountancy_key_${connectionId}`]`. Never touches `localStorage`.
- `useSourcePull()` — wraps the edge call + caches the last result per `(connection_id, endpoint, from_date, to_date)` in React Query.

### 5. Reissue & Revoke

- **Reissue key** — calls `issue-source-key` again with the same `accountancy_store_id` + `source_software_slug` + `source_store_id`. The upsert overwrites `api_key_hash`/prefix/last4 and resets `last_verified_at = null`. Re-show the one-time reveal panel. Operator must paste the new key into the source's Connect dialog again — old key stops working immediately on the source side once they save the new one (the source overwrites its own `api_key_hash`).
- **Revoke** — `UPDATE client_source_connections SET status='revoked' WHERE id=…`. The Pull/Verify functions both reject `status != 'active'`.

### 6. Security checklist

- RLS on every new table — store_admin scoped to their accountancy store; head_admin read-all.
- All three edge functions verify JWT and re-check ownership server-side.
- Raw API key returned exactly once, by `issue-source-key`. Never written back to the DB, never logged.
- `verify-source-connection` and `source-pull` both require the operator to re-supply the key, hash it, and constant-time compare against `api_key_hash`. Server has no way to call upstream without the operator providing the key in that request.
- Validate `base_url` scheme + `/SALEzy-api` suffix to prevent SSRF.
- Permission gating both client-side and server-side.

### 7. Acceptance test

1. Accountancy → store dashboard → **Source Connections** → **+ Connect a branch**.
2. Pick **SALEzy**, enter:
   - Branch label: `Andheri Branch`
   - Source Store ID: copy from SALEzy → store dashboard → My Softwares → Accountancy → Connect dialog → Store ID
   - Source Software ID: same dialog → Software ID
   - Source Base URL: `https://<SALEzy-ref>.supabase.co/functions/v1/SALEzy-api` (also visible as **SALEzy API Base URL** in that dialog)
   - Permissions: leave defaults
3. Submit → expect a `mfy_live_…` key revealed once.
4. Open SALEzy → same Connect Ledger dialog → paste the key into **API Key from Ledger** → **Save**. (This uses SALEzy's existing `addon-connect` flow — already deployed, no changes.)
5. Back in Accountancy → paste the same key into the verify box → **Verify** → expect green check + `active` badge + `last_verified_at` populated.
6. **Pull Now → Sales** → expect 200 + daily aggregates rendered as a bar chart.
7. Repeat steps 1–5 for a second SALEzy branch (different Store ID + new key) → both rows show in the table.
8. Click **Aggregate across all branches** → paste both keys → expect a combined chart summing the two branches.
9. Add a row to `source_software_registry` for Salonfy with its `default_base_url` → repeat the same flow with zero code changes.

## PROMPT END
