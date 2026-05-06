## Why expenses don't show up in Accountancy

The MENUfy ↔ Add-on contract has **two directions** and both need to be correct for each data type. Today only **orders** and **cash register close** are fully wired in MENUfy. Expenses (and customers/inventory/staff) have a PULL endpoint but **no PUSH event** and **no UI client calling them**.

```text
              PUSH (realtime)              PULL (on-demand fetch)
              ----------------             ---------------------
orders        ✅ fireAddonEvent           ✅ /menufy-api/orders
sales         (derived from orders)        ✅ /menufy-api/sales
cash register ✅ cash_register.closed     ✅ /menufy-api/cash-register
expenses      ❌ NOT fired                ✅ /menufy-api/expenses
customers     ❌ NOT fired                ✅ /menufy-api/customers
inventory     ❌ no events                ✅ /menufy-api/inventory
staff         ❌ no events                ✅ /menufy-api/staff
```

So the Accountancy app sees orders (it gets them pushed) but never receives expenses, and unless it actively calls the PULL endpoints with the right permissions, it shows nothing.

## Fix — three pieces

### 1. MENUfy (this remixed project): fire add-on events from the Expense tab

In whatever new component the remixed project uses to insert into `expenses` (and similarly customers), add a fire-and-forget call right after the successful insert:

```ts
import { fireAddonEvent } from "@/lib/addon-webhooks";

const { data: row, error } = await supabase
  .from("expenses").insert({...}).select().single();
if (!error && row) {
  void fireAddonEvent(storeId, "expense.created", {
    expense_id: row.id,
    expense_date: row.expense_date,
    amount: row.amount,
    category: row.category,
    description: row.description,
    vendor_name: row.vendor_name,
    payment_method: row.payment_method,
    has_gst_bill: row.has_gst_bill,
    gst_rate: row.gst_rate,
    receipt_url: row.receipt_url,
    created_at: row.created_at,
  });
}
```

Do the same for new customers (`customer.created`). `cash_register.closed` is already fired. The dispatcher (`addon-push`) and contract already support these event names — no edge-function change needed for events.

### 2. Permissions on the connection must include the new data types

The PULL endpoints check `granted_permissions`. If the Accountancy connection only has `["sales","orders"]`, calling `/expenses` returns 403.

- **PUSH-style key (add-on issued, `acc_live_…`)**: the Accountancy app's `/verify` response must list `["sales","orders","expenses","cash_register","customers","inventory","staff"]`. MENUfy stores exactly what `/verify` returns into `installed_addons.granted_permissions`. Existing connections need to be reinstalled (or run an update) once the Accountancy app is updated to grant those.
- **PULL-style key (MENUfy-issued, `mfy_live_…`)**: in HeadAdmin → Connected Softwares → Accountancy, tick the new permissions, then have the store reconnect (or update `store_addon_connections.data_permissions` for existing rows).

### 3. Accountancy app: actually consume the new data

The Accountancy project must:

1. Implement `/ingest` handlers for `expense.created` and `customer.created` (upsert into its own ledger tables) — same envelope as `order.created`.
2. Periodically (or on-demand) call the PULL endpoints with the per-store key:
   - `GET /menufy-api/expenses?preset=this_month`
   - `GET /menufy-api/cash-register?preset=this_month`
   - `GET /menufy-api/customers?limit=500`
   - `GET /menufy-api/inventory`
   - `GET /menufy-api/staff`
3. Show those tabs in the Accountancy UI sourced from the upserted/cached rows. Use `/sales?basis=paid` totals for the financial books per the contract.

Inventory and staff have no realtime events by design — Accountancy must pull them.

## Files to change in this MENUfy project

- `src/lib/addon-webhooks.ts` — extend `AddonEvent` union to include `"customer.created"` if not already present (it is) and keep `"expense.created"`.
- The new Expense tab component(s) added in the remixed project — call `fireAddonEvent(storeId, "expense.created", {...})` after each insert.
- (Optional) Wherever `customers` rows are inserted — call `fireAddonEvent(storeId, "customer.created", {...})`.
- HeadAdmin → Connected Softwares: ensure Accountancy's default `data_permissions` include `expenses, cash_register, customers, inventory, staff` so future connections inherit them. Existing rows: bulk update `store_addon_connections.data_permissions` via a one-off SQL.

No DB schema changes needed. No edge-function code changes needed in MENUfy (the contract and routes already exist).

## Verification steps after the change

1. Add an expense in the store dashboard → check `installed_addons.last_pushed_at` updates and Accountancy `/ingest` receives `expense.created`.
2. From Accountancy, hit `GET /menufy-api/expenses?preset=this_month` with the stored key → confirm 200 + rows.
3. Reconcile: counts/totals in Accountancy match `/sales?basis=paid` and `/expenses` for the same range.

Once you approve, I'll switch to build mode and implement the MENUfy-side wiring (event firing on expense/customer inserts + permission updates). The Accountancy-side changes happen in that separate project.