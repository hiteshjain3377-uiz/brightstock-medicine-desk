# Plan — Expense → Inventory reverse sync

Today data flows **MENUfy → Add-on** only. Expenses (and their line items) live in the Expense add-on; MENUfy never hears back. To make expense items show up inside a source store's **Inventory tab**, we need a second, reverse channel: **Add-on → Source software**.

The same channel works for any source (MENUfy, Salon, Medicine, …) because it uses the existing `installed_addons` row as the trust anchor.

---

## Architecture

```text
Expense add-on (remix)                 MENUfy / Salon / Medicine (source)
─────────────────────                  ────────────────────────────────
ExpenseForm w/ line items   ──POST──▶  /functions/v1/addon-inbound-inventory
  (qty, name, unit price)                │ verifies inbound key (hash)
                                         │ resolves store_id from key row
                                         ▼
                                       upserts menu_categories ("Expenses")
                                       upserts menu_items (+stock, cost_price)
                                       returns {created, updated}
```

Two keys per connection (add today):
- **outbound key** (already exists) — issued by add-on, MENUfy uses it to push events.
- **inbound key** (new) — issued by source (MENUfy), add-on uses it to write back.

---

## Changes in THIS MENUfy project

### 1. DB migration — `installed_addons`
Add columns:
- `inbound_key_prefix text`
- `inbound_key_hash text`
- `inbound_permissions text[] default '{}'` (e.g. `['inventory.write']`)
- `inbound_last_used_at timestamptz`

(Mirror on `store_addon_connections` if SuperAdmin needs to display it.)

### 2. Edge function `addon-install` (existing)
After saving the outbound row, generate an inbound key:
- format `menufy_in_<store8>_<rand32>`
- store SHA-256 in `inbound_key_hash`, first 12 chars in `inbound_key_prefix`
- return raw key **once** in the install response

UI (`AddonApiDocs` / install dialog) must surface and copy this key with a clear "save it now, shown once" warning.

### 3. New edge function `addon-inbound-inventory`
- Public, `verify_jwt = false`, full CORS.
- Headers: `Authorization: Bearer <inbound_key>`, `X-Source-Store: <uuid>`.
- Body (Zod-validated):
  ```json
  {
    "expense_id": "uuid",
    "expense_date": "2026-05-06",
    "vendor_name": "Acme Foods",
    "items": [
      { "name": "Tomato", "quantity": 5, "unit_price": 30, "category": "Raw Materials", "unit": "kg" }
    ]
  }
  ```
- Steps:
  1. SHA-256 the bearer, look up `installed_addons` by `(store_id, inbound_key_hash)`, status `active`, perm `inventory.write`.
  2. Resolve / create category `"Expenses"` (or use `category` from payload) in `menu_categories`.
  3. For each item: upsert into `menu_items` by `(store_id, lower(name))` — increment `stock` by `quantity`, set `cost_price = unit_price`, set `price = unit_price` if currently 0, set `is_available = true`.
  4. Touch `inbound_last_used_at`.
  5. Return `{ created: n, updated: m }`.

### 4. Inventory UI badge (small)
In `InventoryManagement.tsx`, show a "📥 from Expenses" badge on rows whose `description` (or new `source` column) starts with `expense:` so cafe owners know it came from the add-on. Optional but useful.

### 5. Docs
Append a **"Reverse channel"** section to `docs/addon-integration-contract.md` describing inbound key + `addon-inbound-inventory` body. Add-on devs read this doc.

---

## Prompt to paste into the EXPENSE ADD-ON remix

Copy this verbatim into the Expense Tracker project:

> **Goal:** When I add an expense for a connected source store (MENUfy, Salon, Medicine, …) and the expense has line items (item name, quantity, unit price), automatically push those items into that store's **Inventory** in the source software, using the source's reverse-channel API.
>
> **Where the connection lives**
> When a source store installed this add-on, we already saved a row in our `installed_clients` (or equivalent) table with: `source_software_slug`, `source_store_id`, `source_base_url`, our outbound `api_key_*`. The source ALSO returned an **inbound key** (`menufy_in_xxx` / `salon_in_xxx` / etc.) at install time. We must store that under a new column `source_inbound_key_encrypted` and never log it.
>
> **Schema changes**
> 1. Add `source_inbound_key_encrypted text` and `source_inbound_permissions text[]` to the installed-clients table.
> 2. Extend the expense schema with a child table `expense_items`: `expense_id`, `name`, `quantity numeric`, `unit_price numeric`, `unit text`, `category text`. RLS public.
>
> **UI**
> 3. In the "Add Expense" dialog, add an "Items" section with a repeater (name, qty, unit, unit price, category). Show a per-row subtotal and an auto-computed expense total = sum(qty × unit_price). Validate qty > 0 and unit_price ≥ 0.
> 4. Capture the inbound key during the install/connect flow and persist it (encrypted) on the installed-client row.
>
> **Push to source on save**
> 5. After inserting the expense + items, call:
> ```
> POST {source_base_url}/functions/v1/addon-inbound-inventory
> Authorization: Bearer <decrypted inbound key>
> X-Source-Store: <source_store_id>
> Content-Type: application/json
>
> {
>   "expense_id": "...",
>   "expense_date": "YYYY-MM-DD",
>   "vendor_name": "...",
>   "items": [
>     { "name": "Tomato", "quantity": 5, "unit_price": 30, "unit": "kg", "category": "Raw Materials" }
>   ]
> }
> ```
> Use an edge function `push-inventory-to-source` so the key never touches the browser. Retry once on 5xx, mark connection `errored` with the response body on 4xx (except 401, which means the inbound key was revoked — set `status='reauth_required'`).
>
> **Per-source toggle**
> 6. Add a switch on each connected source in the add-on's settings: "Mirror expense items to Inventory". Default ON for sources whose `inbound_permissions` includes `inventory.write`, hidden otherwise.
>
> **Idempotency**
> 7. Send `expense_id` so the source can dedupe. If user edits/deletes an expense, send a follow-up call with `{ "tombstone": true, "expense_id": ... }` so the source can revert the stock delta.
>
> **No new global secrets needed** — the inbound key is per-connection and lives on the installed-client row.

---

## Order of work

1. Migration + `addon-install` updates here (so the inbound key exists).
2. Deploy `addon-inbound-inventory`.
3. Update `docs/addon-integration-contract.md`.
4. (Optional) inventory-source badge.
5. In the add-on remix, run the prompt above.
6. End-to-end test: install add-on on a test MENUfy store → add an expense with 2 items → confirm both appear in MENUfy Inventory with correct stock and cost.
