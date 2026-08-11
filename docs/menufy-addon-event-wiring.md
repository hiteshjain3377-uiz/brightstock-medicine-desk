# Wiring Add-on Events from SALEzy (Source-Software Side)

If the Accountancy / Payroll / Ledger add-on shows orders but **not**
expenses, customers, or cash-register data, the cause is almost always
that the source software never **pushed** those events. The PULL REST
endpoints (`/SALEzy-api/expenses`, `/customers`, `/cash-register`,
`/inventory`, `/staff`) work, but the add-on usually consumes data from
the realtime push stream first and only falls back to PULL on demand.

This doc lists every place the source software MUST call
`fireAddonEvent(...)` so the contract in
`docs/addon-integration-contract.md` is fully honoured.

## Coverage matrix

| Data       | Realtime PUSH                | PULL endpoint                    |
| ---------- | ---------------------------- | -------------------------------- |
| orders     | `order.created` / `order.completed` | `/SALEzy-api/orders`       |
| sales      | (derived from orders)        | `/SALEzy-api/sales`              |
| expenses   | `expense.created`            | `/SALEzy-api/expenses`           |
| cash       | `cash_register.closed`       | `/SALEzy-api/cash-register`      |
| customers  | `customer.created`           | `/SALEzy-api/customers`          |
| inventory  | — (PULL only, on demand)     | `/SALEzy-api/inventory`          |
| staff      | — (PULL only, on demand)     | `/SALEzy-api/staff`              |

`fireAddonEvent` is fire-and-forget; it never blocks the user flow and
silently no-ops if the store has no installed add-ons.

## 1. Expenses tab — fire on every insert

```ts
import { fireAddonEvent } from "@/lib/addon-webhooks";

const { data: row, error } = await supabase
  .from("expenses")
  .insert({
    store_id: storeId,
    expense_date,
    amount,
    category,
    description,
    vendor_name,
    payment_method,
    has_gst_bill,
    gst_rate,
    receipt_url,
  })
  .select()
  .single();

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

## 2. Customers — fire when a brand-new customer row is created

```ts
if (!error && row && isNewCustomer) {
  void fireAddonEvent(storeId, "customer.created", {
    customer_id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    address: row.address,
    created_at: row.created_at,
  });
}
```

Do NOT fire `customer.created` on every order — only when the row is
actually inserted into `customers` for the first time.

## 3. Cash register close — already wired in this codebase

See `src/components/store/CashRegisterReport.tsx` (`cash_register.closed`).
Mirror that pattern in the remix if the cash register tab was rewritten.

## 4. Orders — already wired

See `POSBilling.tsx`, `OrderManagement.tsx`, `ManualPlatformOrder.tsx`,
and the cash register report (pending → paid path). All push
`order.created` / `order.completed` envelopes that include
`order_id`, `order_number`, `order_type`, `status`, `payment_status`,
`payment_method`, monetary totals, customer info, and `items[]`.

## 5. Inventory and Staff — no realtime events by design

They change rarely and the add-on can fetch them on demand:

- `GET /SALEzy-api/inventory`
- `GET /SALEzy-api/staff`

If a remix wants realtime stock movement, add custom event names
(e.g. `inventory.adjusted`) and extend `EVENT_PERMISSION` in
`supabase/functions/addon-push/index.ts` and the union in
`src/lib/addon-webhooks.ts`. Add-ons that don't subscribe to the new
event are unaffected.

## 6. Permissions checklist

The PULL endpoints reject calls that lack the matching permission.
For Accountancy / Ledger / Payroll the canonical set is:

```
["sales", "orders", "expenses", "cash_register", "customers", "inventory", "staff"]
```

- For **add-on-issued** keys (`acc_live_…`): the add-on's `/verify`
  response must list those slugs. SALEzy stores them verbatim in
  `installed_addons.granted_permissions`. To upgrade existing
  connections without reinstalling, the add-on can re-issue the key or
  the operator can update the row.
- For **SALEzy-issued** keys (`mfy_live_…`): set them in HeadAdmin →
  Connected Softwares → \[Add-on\] → Data Permissions; existing rows in
  `store_addon_connections.data_permissions` need a one-off update.

## 7. Verification

1. Install the add-on on a test store.
2. Add an expense in the Expense tab.
3. Confirm `installed_addons.last_pushed_at` updates and `last_error`
   stays `null`.
4. From the Accountancy app, also call
   `GET /SALEzy-api/expenses?preset=this_month` — should return the
   same row.
5. Reconcile against `/SALEzy-api/sales?basis=paid` totals per the
   accuracy contract in `docs/addon-integration-contract.md`.
