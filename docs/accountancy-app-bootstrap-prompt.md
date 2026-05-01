# Accountancy App — First-Message Bootstrap Prompt

Copy everything below the line into a brand-new Lovable project. It is a
single, self-contained prompt that builds the Accountancy add-on app
end-to-end so any source software (MENUfy, Salon, Hotel, Medicine, …)
can plug in with zero per-integration code.

---

Build me an **Accountancy SaaS web app** using React + Vite + TypeScript,
Tailwind, shadcn/ui, and Lovable Cloud (Supabase) backend. Use a slim
minimal design system, no serif fonts, dark/light token-driven theming
via `index.css`.

## Roles & auth

Two roles via a separate `user_roles` table (enum: `head_admin`, `store_admin`).
Implement standard email + password auth with Lovable Cloud, plus Google
OAuth. Use a `has_role(uuid, app_role)` SECURITY DEFINER function for RLS.
Do NOT enable email auto-confirm.

## Tables (create with migration tool, all RLS-enabled)

### `source_software_registry`
HeadAdmin curates the list of source softwares this Accountancy app can ingest from.
Columns:
- `id uuid pk`
- `name text` (e.g. "MENUfy")
- `slug text unique` (e.g. "menufy")
- `logo_url text`
- `description text`
- `default_permissions text[]` (e.g. `{"sales","orders","expenses","cash_register"}`)
- `is_active boolean default true`
- `display_order int default 0`
- `created_at`, `updated_at` timestamps
RLS: HeadAdmin full CRUD; everyone authenticated can SELECT active rows.

### `accountancy_stores`
One row per Accountancy customer.
Columns: `id`, `name`, `owner_email`, `owner_phone`, `access_code unique`, `created_at`, `updated_at`.
RLS: store_admin can read/update their own; head_admin full access.

### `client_source_connections`
One row per (accountancy_store, source_software, branch). This is the
multi-branch + multi-software ledger.
Columns:
- `id uuid pk`
- `accountancy_store_id uuid not null` → accountancy_stores
- `source_software_id uuid not null` → source_software_registry
- `branch_label text not null` (client-typed, e.g. "Andheri Outlet")
- `api_key_hash text not null` — SHA-256 of the issued key
- `api_key_prefix text not null` — first 12 chars for display
- `permissions text[] not null default '{}'`
- `status text not null default 'pending'` — `pending` until source pings /verify, then `active`
- `last_verified_at timestamptz`
- `last_event_at timestamptz`
- `last_error text`
- `source_store_id text` (filled by /verify, identifies the branch on the source side)
- `source_store_name text`
- `created_at`, `updated_at`
Unique index on `(accountancy_store_id, api_key_hash)`.
RLS: store_admin can manage rows where `accountancy_store_id` belongs to them; head_admin full access.

### `incoming_events`
Append-only push log.
Columns: `id`, `connection_id uuid` → client_source_connections,
`event text`, `payload jsonb`, `received_at timestamptz default now()`.
RLS: head_admin read all; store_admin reads only their own connections' events.

## Edge functions (`verify_jwt = false` for the two public ones)

### `verify` (public)
Called by source software when client pastes the key.
- Read `Authorization: Bearer <key>` → SHA-256 → look up
  `client_source_connections.api_key_hash`. 401 if not found.
- Read body: `{ source_software_slug, source_store_id, source_store_name }`.
- Update row: `status='active'`, `last_verified_at=now()`, store source_store_id/name.
- Respond:
  ```json
  {
    "verified": true,
    "addon_slug": "accountancy",
    "addon_name": "Accountancy",
    "permissions": ["sales","orders","expenses","cash_register"],
    "client_branch_id": "<row id>"
  }
  ```

### `ingest` (public)
Called by source software for every event.
- Same key lookup. 401 if missing/revoked.
- Insert into `incoming_events`, update `last_event_at`.
- Respond `{ "received": true }`.

### `generate-connection-key` (authenticated)
Called from the Accountancy store dashboard when client clicks "Add Branch".
- Body: `{ accountancy_store_id, source_software_id, branch_label }`.
- Generate raw key `acc_live_<store8>_<rand32>`.
- Insert row with hash + prefix + permissions copied from registry's
  `default_permissions`.
- Return raw key once. Never log it.

## Pages / UI

### HeadAdmin
- **Dashboard** — counts of registries, accountancy stores, active connections, events/24h.
- **Source Software Registry** — table + "Add Software" dialog (name, slug, logo upload to a `software-logos` bucket, default permissions chips, active toggle).
- **Accountancy Stores** — list, create, deactivate.

### Store Admin (Accountancy store dashboard)
- **Sources tab** — auto-renders one card per active row in
  `source_software_registry`. Card shows logo + name + count of connected
  branches.
- Inside each card: list of branches (label, status badge, permissions,
  last_event_at, "Re-key", "Revoke"). Plus an **"Add Branch"** button.
- **Add Branch dialog**: input `branch_label` → call
  `generate-connection-key` → show raw key once with a "Copy" button and
  step-by-step instructions: *"Open \[Source\] → Settings → My Softwares
  → Add Software → Accountancy → paste this key."*
- **Events tab** — paginated table from `incoming_events`, filterable by
  source software and date range.

## Design

Slim minimal: 1px borders (`border-border`), generous whitespace, neutral
palette with one accent for primary actions. No serif. Use semantic
tokens defined in `index.css` — never hard-code colors in components.
shadcn primitives only; no custom heavy components.

## Out of scope (build later)

- Per-software normalizers (turning raw events into accounting entries).
- Reports / P&L / GST exports.
- Subscription billing.

Build everything above end-to-end. After every migration, fix any
linter warnings related to the new tables.
