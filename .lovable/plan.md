
# Prompt to paste into the Accountancy add-on Lovable project

Copy everything below the line into the Accountancy app's chat. It is self-contained — it updates `/verify`, `/ingest`, adds a PULL fallback worker, and wires the UI tabs so Expenses / Cash / Customers / Inventory / Staff populate the same way Orders does today.

No changes are needed in this MENUfy project — the push pipeline, snapshot cron, and PULL REST endpoints are already live and granting all 7 permissions.

---

## What to do in the Accountancy app

You currently only handle `order.completed` / `order.created` from MENUfy, so the Accountancy UI shows data only for Sales/Orders. MENUfy now pushes 7 data types and exposes matching pull endpoints. Wire all of them end-to-end.

### 1. Update the `/verify` edge function

When MENUfy (or any source) installs a connection, return the full permission set so the source stores it in `granted_permissions` and starts pushing every event type:

```ts
return new Response(JSON.stringify({
  verified: true,
  addon_slug: "accountancy",
  addon_name: "Accountancy",
  permissions: [
    "sales", "orders",
    "expenses", "cash_register",
    "customers", "inventory", "staff"
  ],
  client_branch_id: connectionRow.id,
}), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }});
```

Existing connections already had their permissions backfilled from MENUfy, so no reinstall is required, but new ones must use this list.

### 2. Extend the `/ingest` edge function

The push envelope from MENUfy is always:

```json
{
  "source_software": "menufy",
  "source_store_id": "<uuid>",
  "event": "<event-name>",
  "occurred_at": "<iso>",
  "data": { ... }
}
```

After the existing key lookup + `incoming_events` insert, branch on `event` and upsert into the appropriate normalized table. Add handlers for ALL of these event names:

| event                       | target table         | upsert key                           |
|-----------------------------|----------------------|--------------------------------------|
| `order.created`             | `acc_orders`         | `(connection_id, source_order_id)`   |
| `order.completed`           | `acc_orders`         | `(connection_id, source_order_id)`   |
| `expense.created`           | `acc_expenses`       | `(connection_id, source_expense_id)` |
| `expenses.snapshot`         | `acc_expenses`       | bulk replace by `connection_id`      |
| `cash_register.closed`      | `acc_cash_close`     | `(connection_id, source_register_id)`|
| `cash_register.snapshot`    | `acc_cash_close`     | bulk replace by `connection_id`      |
| `customer.created`          | `acc_customers`      | `(connection_id, source_customer_id)`|
| `customers.snapshot`        | `acc_customers`      | bulk replace by `connection_id`      |
| `inventory.snapshot`        | `acc_inventory`      | bulk replace by `connection_id`      |
| `staff.snapshot`            | `acc_staff`          | bulk replace by `connection_id`      |

For `*.snapshot` events `data` is `{ items: [...] }`. Treat snapshot as authoritative: delete the existing rows for that `connection_id` and insert the new array in one transaction. For singular `*.created` / `*.closed` events upsert a single row.

Use the migration tool to create the tables above if they don't exist. Each table needs:
- `id uuid pk default gen_random_uuid()`
- `connection_id uuid not null` → `client_source_connections`
- `source_<entity>_id text` (the original id from MENUfy, used for upsert)
- payload columns matching the MENUfy contract (see `docs/addon-integration-contract.md`)
- `received_at timestamptz default now()`
- RLS: store_admin sees rows whose `connection_id.accountancy_store_id` belongs to them; head_admin all.

### 3. Add a PULL fallback worker

Push is best-effort — add a scheduled edge function `pull-tick` (cron every 10 min) that, for every `client_source_connections` row with `status='active'`:

```
GET {source_base}/menufy-api/orders?preset=this_month
GET {source_base}/menufy-api/expenses?preset=this_month
GET {source_base}/menufy-api/cash-register?preset=this_month
GET {source_base}/menufy-api/customers?limit=500
GET {source_base}/menufy-api/inventory
GET {source_base}/menufy-api/staff
```

Send `Authorization: Bearer <raw key>` (the `mfy_live_…` key MENUfy issued during PULL setup, stored encrypted on your side). Upsert results into the same tables as `/ingest`. This guarantees data even if a push was missed and lets the UI populate immediately after a fresh connection.

Store the source's base URL on `client_source_connections` (add a `source_base_url text` column if missing).

### 4. Wire the dashboard tabs

In the store-admin dashboard, the existing "Orders" tab pattern reads from `acc_orders` filtered by the current `accountancy_store_id`. Duplicate that pattern for five new tabs:

- **Expenses** → `acc_expenses` (columns: date, category, vendor, amount, gst, payment method)
- **Cash Register** → `acc_cash_close` (date, counter, opening, cash sales, upi, card, online, closing, difference)
- **Customers** → `acc_customers` (name, phone, total orders, total spent, vip)
- **Inventory** → `acc_inventory` (item name, category, price, stock, last updated)
- **Staff** → `acc_staff` (name, role, phone, status)

Each tab: source-software filter chip + branch filter + date range + Excel export, identical to the Orders tab. The "No data yet" empty states will populate within seconds of step 2 + 3 going live.

### 5. Verification

1. Add an expense in the connected MENUfy store → row appears in Accountancy → Expenses within ~5s. Push log shows 200.
2. Close a cash register in MENUfy → row in Cash Register tab.
3. Add a customer in MENUfy POS → row in Customers tab.
4. Wait for the next 5-min snapshot tick → Inventory and Staff tabs populate.
5. Disable push (revoke + reissue) → trigger pull worker → all tabs still populate from REST.

### Out of scope for this prompt

- Normalizers that turn raw events into double-entry accounting journals.
- P&L / GST report generation.
- Per-source-software custom field mapping (handle later when adding Salon, Hotel, etc.).

Build steps 1–4 end-to-end and run the verification in step 5.

---

## Notes for you (the MENUfy side)

Nothing to change here. After you paste the above into the Accountancy project and it ships:

- Existing connections already have `granted_permissions` backfilled to the full 7-slug list, so pushes will start flowing the moment the new `/ingest` handlers are deployed.
- The `addon-snapshot-tick` cron in this project already pushes inventory/staff/customers/expenses/cash snapshots every 5 min.
- If you want me to confirm the push pipeline is healthy after the Accountancy app deploys, ask me to check `installed_addons.last_pushed_at` / `last_error` for the live store.
