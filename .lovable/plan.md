# Plan: Add-on-Owned Multi-Software, Multi-Branch Connection Architecture

You confirmed:

- **Add-on (Accountancy) generates the API key** (reverse of today's flow).
- **Each add-on's HeadAdmin owns its own registry** of supported source softwares.
- **Do both**: polish MENUfy here AND deliver a ready-to-paste prompt for the Accountancy app project.

---

## Concept (text diagram)

```text
ACCOUNTANCY APP (separate Lovable project, owned by you)
  HeadAdmin
    └── source_software_registry
          rows: MENUfy, Salon Pro, Hotel X, Medicine Y …
          (name, logo, api_base_url, key_install_endpoint, default_permissions)

  Accountancy Store (one purchased subscription = one client)
    └── Auto-renders one "Connect" card per active registry row
          └── "Add Branch" button (unlimited per software)
                └── Per branch:
                    1. Client types branch label ("Andheri Outlet")
                    2. Accountancy GENERATES key:  acc_live_<store8>_<rand32>
                    3. Stores SHA-256 hash + permissions in client_source_connections
                    4. Shows raw key once + a "How to install" link
                     5.The whatever addon software in the headadmin dashbaord of the 
menufy will be added that software will be seen in the menufy admin/sotre branch dashbaord to connect in the my software tab of the menufy store branch  dashbaord

                    6. Client opens MENUfy branch → My softwares → Add sostware →  Accountancy → pastes key like it is pasting now i.e the UX currently → MENUfy calls Accountancy /verify with the key
                       → Accountancy marks status = active, returns granted permissions
                    7. From now on, MENUfy pushes data to Accountancy using that key
```

```text
KEY OWNERSHIP REVERSAL

Today:  MENUfy issues mfy_live_… → add-on stores it → add-on calls MENUfy.
New:    Accountancy issues acc_live_… → MENUfy stores it →
        MENUfy PUSHES events to Accountancy with that key in the header.

Both directions can coexist. The new direction is what enables the add-on
to be the "command center" that aggregates many softwares.
```

---

## Why this scales without a custom integration per software

Every source software (MENUfy, Salon, Hotel…) implements the **same tiny contract**:

1. **Settings → Add-ons → Accountancy/etc.** screen with a "Paste key" field per branch.
2. On paste, source calls `POST {addon_base_url}/verify` with `Authorization: Bearer <pasted_key>` and a JSON body `{ source_software_slug, source_branch_id, source_branch_name }`.
3. On 200, source stores the key (hashed) + the permissions array returned, and from then on **pushes** events to `{addon_base_url}/ingest` with the key in the header.

So the source side never needs to know what the add-on does — only "verify, then push". One implementation in MENUfy is reused by every future add-on.

---

## What I'll build in MENUfy (this project) — Phase 1

### A. Generic outbound integration layer

**Tables (new)** in MENUfy:

- `installed_addons` — one row per add-on the store has installed, per branch:

  | column                 | type                                                    |
  | ---------------------- | ------------------------------------------------------- |
  | id                     | uuid                                                    |
  | store_id               | uuid                                                    |
  | addon_slug             | text (`accountancy`, `payroll`, …)                      |
  | addon_name             | text                                                    |
  | addon_base_url         | text (where to POST /verify and /ingest)                |
  | api_key_hash           | text (SHA-256 of the key the client pasted)             |
  | api_key_prefix         | text (first 12 chars for display, e.g. `acc_live_a1b…`) |
  | granted_permissions    | text (echoed by /verify)                                |
  | status                 | text (`active`, `error`, `revoked`)                     |
  | last_pushed_at         | timestamptz                                             |
  | last_error             | text                                                    |
  | created_at, updated_at | timestamptz                                             |

- Unique index on `(store_id, addon_slug, api_key_hash)`.

### B. UI: "Add-ons" tab in Store Admin → Settings

- One section per known add-on slug (MENUfy HeadAdmin curates the list of slugs in `platform_softwares`, reusing the existing table).
- Per section: list of currently-installed branches + an **"Install / Connect"** dialog:
  - Field: paste API key.
  - On submit, MENUfy calls the add-on's `${addon_base_url}/verify` with the key.
  - On success, saves to `installed_addons`, shows the granted permissions.
- "Revoke" button → marks `status = 'revoked'` and stops pushing.

### C. Generic outbound dispatcher (replaces narrow webhook dispatcher)

Edge function: `addon-push` (or rename existing `menufy-webhook-dispatch`):

- Triggered by the existing `fireAddonEvent` helper after order/expense/cash-register events.
- For each `installed_addons` row of the store with matching permission, POST `{addon_base_url}/ingest` with:
  - Headers: `Authorization: Bearer <raw_key_from_runtime_cache>`, `X-Source-Software: menufy`, `X-Source-Store: <store_id>`, `X-Event: order.completed`.
  - Body: standardized event envelope.
- Failures logged into `last_error` and `status='error'` after N retries.

> Note: We need the **raw** key to push, but we only stored the hash. So we keep the raw key encrypted at rest using `pgsodium` or store the raw key in `installed_addons.api_key_encrypted` (AES-GCM with a `SUPABASE_SECRET_KEYS`-derived key) and the hash only for fast lookup. I'll use the encrypted-at-rest approach (already supported by `SUPABASE_SECRET_KEYS` in your secrets list).

### D. Documentation

`docs/addon-integration-contract.md` — the public spec every add-on must implement (`/verify`, `/ingest`, event envelope, permission names). This is what you'll hand to anyone building a future add-on.

---

## What I'll deliver as a ready-to-paste prompt — Phase 2

A single Markdown file `docs/accountancy-app-bootstrap-prompt.md` containing the **full first-message prompt** to paste into a fresh Lovable project. It will instruct that project to build:

1. **HeadAdmin pages**
  - Source Software Registry CRUD (name, slug, logo upload, default_permissions).
2. **Accountancy Store dashboard**
  - "Sources" tab with one card per registry row.
  - "Add Branch" dialog: branch label → generate `acc_live_…` key → show once → save hashed.
  - Per-branch row: status, last_pushed_at, granted_permissions, "Re-key", "Revoke".
3. **Tables**: `source_software_registry`, `client_source_connections`, `incoming_events` (raw push log).
4. **Edge functions**:
  - `verify` — called by source software when client pastes the key. Validates hash, returns permissions.
  - `ingest` — accepts pushed events, validates key hash + scope, writes to `incoming_events`, then dispatches to per-software normalizers.
5. **Auth**: Lovable Cloud, role-based (HeadAdmin vs Store Admin), RLS.
6. **Design**: matches your slim minimal system; no serif.

The prompt will be self-contained — copy → paste → new app gets built end-to-end.

---

## File-level changes for Phase 1 (MENUfy side)


| File                                                                        | Change                                                                                 |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `supabase/migrations/<new>.sql`                                             | Create `installed_addons` table + indexes + RLS                                        |
| `supabase/functions/addon-install/index.ts`                                 | NEW — accepts pasted key, calls add-on `/verify`, stores row                           |
| `supabase/functions/addon-push/index.ts`                                    | NEW — generic outbound pusher, uses `installed_addons`                                 |
| `supabase/functions/menufy-webhook-dispatch/index.ts`                       | Keep for back-compat; new code calls `addon-push`                                      |
| `src/lib/addon-webhooks.ts`                                                 | Switch to invoke `addon-push`                                                          |
| `src/components/cafe/SoftwareManager.tsx` (or new `InstalledAddonsTab.tsx`) | UI to install/list/revoke per branch                                                   |
| `supabase/config.toml`                                                      | Add `[functions.addon-install]` and `[functions.addon-push]` with `verify_jwt = false` |
| `docs/addon-integration-contract.md`                                        | NEW — public spec                                                                      |
| `docs/accountancy-app-bootstrap-prompt.md`                                  | NEW — Phase 2 deliverable                                                              |
| `mem://features/addon-integration-architecture`                             | Update to reflect bidirectional flow                                                   |


No changes to `platform_softwares` schema; we'll just add a few rows for known add-on slugs and reuse `addon_supabase_url` as `addon_base_url`.

---

## Out of scope for this build

- Building the Accountancy app itself (lives in its own Lovable project — Phase 2 prompt enables that).
- OAuth-style auto-handshake (you chose paste-and-verify).
- Hub-Spoke registry sharing (you chose per-add-on registry).

---

## After approval I will:

1. Create the migration + tables + RLS.
2. Build `addon-install` and `addon-push` edge functions.
3. Add the "Connected Add-ons" UI inside Store Admin → Settings.
4. Write `docs/addon-integration-contract.md`.
5. Write `docs/accountancy-app-bootstrap-prompt.md` (your copy-paste starter).
6. Update memory.

Tell me to proceed and I'll switch to build mode.