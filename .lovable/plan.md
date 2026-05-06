## Goal
When the Accountancy add-on saves an expense with line items, those items should appear in the MENUfy store's **Inventory** tab (with a "From Accountancy" badge). To make that work, MENUfy must (a) hand the Accountancy app an **inbound key + endpoint** during connection, and (b) accept ingest calls on that endpoint.

## Why your current setup fails
Your Accountancy add-on connected via the **PULL** flow (it pasted a `mfy_live_` key into MENUfy → row in `store_addon_connections`). That flow only lets the add-on *read* from MENUfy. It never returned an inbound key, so the add-on has nothing to POST back with.

A separate inbound endpoint already exists (`addon-inbound-inventory`) — but it only works for the **PUSH** flow (`installed_addons` rows with `inbound_key_hash`). We need to bring the same capability to PULL connections.

## About the Accountancy Supabase URL
You **do not** need it. MENUfy never queries Accountancy. The flow is one-way:
```
Accountancy (saves expense) → POST → MENUfy /inventory-ingest → inventory_mirror → Inventory UI
```
Authentication is just the bearer inbound key MENUfy gave it.

## Plan

### 1. Database migration
Add inbound columns to `store_addon_connections` (mirror what `installed_addons` already has):
- `inbound_key_prefix text`
- `inbound_key_hash text` (unique)
- `inbound_permissions text[] default '{}'`
- `inbound_last_used_at timestamptz`

(No new `inventory_mirror` table — we'll reuse `menu_items` tagged with `[expense:<id> qty:N ...]` exactly like `addon-inbound-inventory` already does. Inventory UI can show a badge when `description` contains `expense:`.)

### 2. Update `menufy-api/verify`
On every call (idempotent):
- If the connection row has `inventory.write` in `data_permissions` (or always, your call) AND has no `inbound_key_hash` yet → mint `mfy_inbound_<store8>_<random>`, store the SHA-256 hash + prefix + `inbound_permissions: ['inventory.write']`.
- Always return:
```json
{
  "verified": true,
  "store_id": "...",
  "store_name": "...",
  "permissions": [...],
  "inbound_api_key": "mfy_inbound_xxx",        // ONLY on first mint
  "inbound_api_key_prefix": "mfy_inbound_...",
  "inbound_endpoint": "https://<project>.supabase.co/functions/v1/menufy-api/inventory-ingest",
  "inbound_permissions": ["inventory.write"]
}
```
On subsequent verifies the raw key is omitted (only prefix returned). The Accountancy app's "Re-verify" button picks up the key the first time.

### 3. New route `menufy-api/inventory-ingest`
Add a `case "inventory-ingest"` in the existing `menufy-api` function (or a sibling function — same pattern as `addon-inbound-inventory`):
- Accept `Authorization: Bearer <raw>`, SHA-256 it, look up in `store_addon_connections.inbound_key_hash`.
- Verify `status='active'` and `'inventory.write'` ∈ `inbound_permissions`.
- Body: `{ expense_id, expense_date?, vendor_name?, tombstone?, items:[{name,quantity,unit_price,category?,unit?}] }`
- Reuse the upsert/tombstone logic already proven in `supabase/functions/addon-inbound-inventory/index.ts` (tag `[expense:<id> qty:N ...]` in `menu_items.description`, increment stock, set `cost_price`).
- Update `inbound_last_used_at`.

### 4. Inventory UI badge
In `src/components/cafe/InventoryManagement.tsx`, when an item's `description` matches `/\[expense:/`, render a small "From Accountancy" badge (look up source name via the matching `store_addon_connections` → `platform_softwares` row).

### 5. Tell the Accountancy project
After the above ships:
> Add a "Re-verify connection" button that re-POSTs to `${menufy_base}/functions/v1/menufy-api/verify` with the same `mfy_live_` key. Capture `inbound_api_key`, `inbound_endpoint`, `inbound_permissions` from the response and store them on the connection row. On expense save, if `mirror_expense_items_to_inventory` is true and `inventory.write` is granted, POST line items to `inbound_endpoint` with `Authorization: Bearer <inbound_api_key>`. On expense delete, POST `{ expense_id, tombstone: true }`.

## Result
Add an expense with items in Accountancy → it POSTs to MENUfy's ingest → those items appear in the MENUfy store's Inventory tab with a source badge. Delete the expense → tombstone reverts the stock.

Approve this and I'll run the migration and ship the code.