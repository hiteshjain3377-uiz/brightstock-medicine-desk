
## Why only sales/orders show in the Accountancy app

Two layers must both be correct for any data type to flow. Today only `orders` is fully correct end-to-end.

```text
                     PUSH (realtime)         PULL (REST)
                     ---------------         -----------
orders / sales       ✅ fired in POS,        ✅ /menufy-api/orders, /sales
                       OrderManagement,
                       CashRegister,
                       ManualPlatformOrder
expenses             ✅ fired in new tab     ✅ /menufy-api/expenses
cash register        ✅ fired on close       ✅ /menufy-api/cash-register
customers            ❌ never fired          ✅ /menufy-api/customers
inventory            ❌ no event by design   ✅ /menufy-api/inventory
staff                ❌ no event by design   ✅ /menufy-api/staff
```

But even the events that ARE fired are being **dropped silently**. Looked at `installed_addons` for the live store — every row has:

```
granted_permissions: []    last_pushed_at: null
```

The dispatcher (`addon-push`) only forwards an event when `granted_permissions` includes the matching slug (`expenses`, `customers`, `cash_register`, …). With `[]` it filters everything out. Orders only "appear" in Accountancy because Accountancy is pulling `/menufy-api/orders` itself — not because it received a push.

So the fix is in **three places**: this MENUfy project, the connection permissions, and the Accountancy add-on itself.

---

## 1. Fixes in this MENUfy project

### 1a. Fire `customer.created`
Add `fireAddonEvent(storeId, "customer.created", {...})` after every successful insert into `customers`. Search for `.from("customers").insert(` — wire each call site (digital menu order flow, POS, manual customer add, reservations).

### 1b. Add periodic snapshot pushes for inventory & staff
Realtime per-row events don't fit these tables. Instead extend the contract with two new event names that send the full snapshot the dispatcher already has permission slugs for:

- `inventory.snapshot` → permission `inventory`
- `staff.snapshot` → permission `staff`

Implementation: a tiny scheduled Edge Function `addon-snapshot-tick` (cron every 5 min) that, for every active `installed_addons` row whose `granted_permissions` includes `inventory`/`staff`, calls `addon-push` with the current rows. No UI changes needed.

Files to change:
- `src/lib/addon-webhooks.ts` — extend `AddonEvent` union with `customer.created` (already there), `inventory.snapshot`, `staff.snapshot`.
- `supabase/functions/addon-push/index.ts` — extend `EVENT_PERMISSION` map.
- `supabase/functions/addon-snapshot-tick/index.ts` — new function + cron entry in `supabase/config.toml`.
- Customer insert sites (POS, ManualPlatformOrder, DigitalMenu order, Reservation) — add `fireAddonEvent`.

### 1c. HeadAdmin → Connected Softwares: default permissions
For the Accountancy software entry, ensure `data_permissions` defaults include:
`["sales","orders","expenses","cash_register","customers","inventory","staff"]`. Future PULL connections (`mfy_live_…`) inherit this.

### 1d. Backfill existing connections
One-off SQL to update already-installed Accountancy rows:
```sql
update installed_addons
set granted_permissions = '["sales","orders","expenses","cash_register","customers","inventory","staff"]'::jsonb
where addon_slug in ('ledger','purchase','accountancy');

update store_addon_connections
set data_permissions = '["sales","orders","expenses","cash_register","customers","inventory","staff"]'
where software_id in (select id from platform_softwares where lower(name) like '%account%' or lower(name) like '%ledger%');
```

This alone unblocks the expense/cash/customer pushes you've already wired but that are being filtered out.

---

## 2. Fixes in the Accountancy add-on (separate project)

The add-on is a completely separate Supabase project. It must:

### 2a. Update `/verify` to grant the new permissions
When MENUfy installs, `/verify` must return:
```json
{ "addon_slug": "accountancy",
  "permissions": ["sales","orders","expenses","cash_register","customers","inventory","staff"] }
```
Existing stores then need to "Reinstall / Reconnect" once so the new list is saved into `installed_addons.granted_permissions`. (Or rely on the SQL backfill above.)

### 2b. Extend `/ingest` to handle the new event names
Currently only `order.completed` / `order.created` are handled. Add upsert handlers for:
- `expense.created`        → upsert into `expenses` ledger table
- `cash_register.closed`   → upsert into `cash_close` table
- `customer.created`       → upsert into `customers` table
- `inventory.snapshot`     → replace cached `inventory_items` for that store
- `staff.snapshot`         → replace cached `staff` for that store

All envelopes use the same shape MENUfy sends:
```json
{ "source_software":"menufy", "source_store_id":"…",
  "event":"expense.created", "occurred_at":"…", "data":{…} }
```

### 2c. Add a PULL fallback worker
Even with push wired, run a worker every ~10 min per connected store that calls:
```
GET /menufy-api/expenses?preset=this_month
GET /menufy-api/cash-register?preset=this_month
GET /menufy-api/customers?limit=500
GET /menufy-api/inventory
GET /menufy-api/staff
```
using the per-store key. This guarantees the Accountancy tabs (Expenses / Cash / Inventory / Customers / Staff) show data even before the next push, and it self-heals after any missed event.

### 2d. Wire the Accountancy UI tabs to the upserted/cached tables
The "No data yet" panel you're seeing in the Accountancy Expenses tab is just the UI reading an empty local table. Once 2b + 2c land it populates immediately.

---

## Verification after the change

1. Add a new expense in the store dashboard → check `installed_addons.last_pushed_at` updates and `last_error` stays null.
2. In Accountancy, open the Expenses tab → row appears within seconds.
3. Run `GET /menufy-api/expenses?preset=this_month` from Accountancy with the stored key → returns 200 with the same row.
4. Repeat for a new customer, a cash register close, a stock change (after next snapshot tick), and a new staff member.

No DB schema changes are needed in MENUfy beyond the one-off backfill SQL. The only new code in this project is the customer event fan-out, the snapshot tick function, and the dispatcher's event→permission map entries.
