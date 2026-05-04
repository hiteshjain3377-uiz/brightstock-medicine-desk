## What is going wrong

I checked MENUfy’s current analytics code and backend API. The wrong numbers in the remixed Accountancy project are very likely coming from a mix of these issues:

1. **Date range is being interpreted incorrectly**
   - MENUfy’s `/menufy-api/sales` currently filters `created_at` directly with `from_date` / `to_date`.
   - If the Accountancy app sends `to_date=2026-05-04`, the backend can treat it like `2026-05-04 00:00:00`, which excludes most/all orders on May 4.
   - It also groups by `created_at.slice(0, 10)`, which is UTC date, not the store’s local business date.

2. **The remixed project is probably mixing custom range and KPI presets**
   - In your screenshots, MENUfy Analytics shows **₹8,012 / 26 orders** for the year.
   - The database also shows PUNJABI GHAR has **₹8,012 across 26 orders** recently.
   - The Accountancy/Pulled Data screen shows values like **₹4,434 / 14 orders**, which looks like it is using a last-7-days subset while the label says a larger range.

3. **Realtime push is incomplete**
   - MENUfy already has an add-on push system, but not every order path fires a full event.
   - POS orders are saved, but the POS checkout path does not currently push a complete `order.completed` event to installed add-ons.
   - Cash Register payment push exists, but its payload is minimal.

4. **There is no single canonical analytics endpoint yet**
   - MENUfy dashboard, cash register, and add-on API use slightly different filters.
   - The remixed project should not guess KPI formulas. MENUfy should expose a canonical summary response and the Accountancy app should use that.

## What I recommend changing in this MENUfy project

### 1. Make `/menufy-api/sales` a canonical, accurate source

Update `supabase/functions/menufy-api/index.ts` so `/sales` supports:

- `preset=today|yesterday|last_7_days|this_month|this_year|custom`
- `from_date=YYYY-MM-DD`
- `to_date=YYYY-MM-DD`
- `timezone=Asia/Kolkata` default
- `basis=dashboard|paid`

Behavior:

- `to_date` must be **inclusive through end of local day**.
- Server should convert local date ranges to UTC safely.
- Server should return both daily rows and exact totals:

```json
{
  "store_id": "...",
  "store_name": "PUNJABI GHAR",
  "basis": "dashboard",
  "timezone": "Asia/Kolkata",
  "range": {
    "from_date": "2026-04-01",
    "to_date": "2026-05-04",
    "from_utc": "...",
    "to_utc_exclusive": "..."
  },
  "totals": {
    "total_orders": 26,
    "gross_revenue": 8012,
    "tax_collected": 0,
    "discount_given": 0,
    "net_revenue": 8012,
    "online_revenue": 0,
    "offline_revenue": 8012
  },
  "data": [
    {
      "date": "2026-05-04",
      "total_orders": 1,
      "gross_revenue": 370,
      "tax_collected": 0,
      "discount_given": 0,
      "net_revenue": 370
    }
  ]
}
```

Recommended default:

- `basis=dashboard` to match MENUfy Analytics cards.
- Optional `basis=paid` for Accountancy financial books if you only want paid transactions.

### 2. Fix `/menufy-api/orders` date filtering too

Update `/orders` to use the same date parser so detailed order pulls match summary pulls exactly.

Also ensure pagination is always respected so the remixed project can fetch more than 500/1000 orders without silently missing data.

### 3. Push complete realtime order events to add-ons

Add/strengthen `fireAddonEvent(...)` calls in these places:

- `src/components/cafe/POSBilling.tsx`
  - After order and order items are inserted, fire `order.completed` with full order + items.

- `src/components/cafe/ManualPlatformOrder.tsx`
  - After online/manual platform order is inserted, fire `order.created`.

- `src/components/cafe/OrderManagement.tsx`
  - When an order becomes `completed`, fire `order.completed` with full details.

- `src/components/cafe/CashRegisterReport.tsx`
  - Keep the current event, but enrich the payload with subtotal, tax, discount, order type, online/offline, platform, payment status, and line items.

### 4. Add a small integration accuracy note in docs

Update `docs/addon-integration-contract.md` to tell add-on/remixed projects:

- Use MENUfy `/sales` totals as source of truth.
- Do not calculate date ranges in UTC.
- Use presets from the source API where possible.
- Upsert pulled orders by `source_order_id`.
- Reconcile local totals against `/sales.totals`.

## Prompt to give the remixed Accountancy project

Copy/paste this into the Accountancy/remixed project:

```text
Fix the MENUfy connected-store data accuracy.

Problem:
The dashboard/KPI cards and custom date range totals are showing wrong numbers after connecting a MENUfy store. The Accountancy app must treat MENUfy as the source of truth and must not reuse stale cached totals or calculate ranges incorrectly.

Implement these changes:

1. Create one shared MENUfy fetch layer used by all KPI cards, date filters, branch views, and charts.

Use the connected branch API key with:
Authorization: Bearer <mfy_live_or_connected_key>

For summary/KPI data call:
GET <menufy_api_base_url>/sales?preset=<preset>&basis=dashboard&timezone=Asia/Kolkata

Supported presets:
- today
- yesterday
- last_7_days
- this_month
- this_year

For custom date range call:
GET <menufy_api_base_url>/sales?preset=custom&from_date=YYYY-MM-DD&to_date=YYYY-MM-DD&basis=dashboard&timezone=Asia/Kolkata

Important:
- Treat `to_date` as inclusive, not midnight at the start of the day.
- Do not convert selected dates using UTC `.toISOString().slice(0,10)` if it changes the local day.
- Use local date strings in `YYYY-MM-DD` for Asia/Kolkata.
- Do not filter a previous Last 7 Days dataset when the user selects Month, Year, Today, Yesterday, or a custom range. Re-fetch or query from a fully synced local table.

2. Use MENUfy `/sales` response totals as the source of truth.

Use:
response.totals.gross_revenue
response.totals.net_revenue
response.totals.total_orders
response.totals.tax_collected
response.totals.discount_given

Do not recalculate KPI totals from stale chart rows if the API already returns totals.

3. Fix KPI button logic.

When the user clicks:
- Today → call `/sales?preset=today&basis=dashboard&timezone=Asia/Kolkata`
- Yesterday → call `/sales?preset=yesterday&basis=dashboard&timezone=Asia/Kolkata`
- 7d / Last 7 Days → call `/sales?preset=last_7_days&basis=dashboard&timezone=Asia/Kolkata`
- Month → call `/sales?preset=this_month&basis=dashboard&timezone=Asia/Kolkata`
- Year → call `/sales?preset=this_year&basis=dashboard&timezone=Asia/Kolkata`

Update both the KPI cards and chart/table data from the same returned response.

4. Fix custom date range logic.

When the selected range is Apr 01 – May 04, send exactly:
from_date=2026-04-01
to_date=2026-05-04

The UI label and the API request must match. Clear old data before loading the new range to avoid showing a previous preset total under a custom range label.

5. For detailed order sync, call MENUfy `/orders` with the same date params and paginate until all pages are fetched.

Example:
GET /orders?from_date=2026-04-01&to_date=2026-05-04&limit=500&offset=0&timezone=Asia/Kolkata
GET /orders?from_date=2026-04-01&to_date=2026-05-04&limit=500&offset=500&timezone=Asia/Kolkata

Stop only when returned rows are fewer than limit or returned count is reached.

6. Store pulled orders using stable source IDs.

In the Accountancy database, save:
- source_software = "menufy"
- source_store_id
- source_order_id = MENUfy order id
- source_order_number
- source_created_at
- source_business_date
- total_amount
- tax_amount
- discount_amount
- payment_status
- order_status
- is_online_order
- online_platform

Use an upsert/unique key on `(source_software, source_store_id, source_order_id)` so repeated syncs update the same transaction instead of duplicating it.

7. Add reconciliation/debug output.

For the currently selected branch/range, show:
- API gross revenue
- Locally stored gross revenue
- Difference
- API order count
- Local order count
- Difference
- Last synced time

If the difference is not zero, show a “Re-sync from MENUfy” button that re-fetches `/orders` and `/sales` for that exact range.

8. Realtime ingest support.

If the Accountancy app exposes `/verify` and `/ingest`, implement `/ingest` to accept MENUfy push events:
- order.created
- order.completed
- expense.created
- cash_register.closed

On `order.created` or `order.completed`, upsert by MENUfy order id and then refresh any visible KPI for that branch/range.

9. Expected validation for PUNJABI GHAR based on current MENUfy data:
- This year / full current data should show ₹8,012 and 26 orders when using `basis=dashboard`.
- Paid-only accounting basis should show ₹7,792 and 25 orders if using `basis=paid`.
- May 04, 2026 should include ₹370 and 1 order.

Make the Accountancy UI match MENUfy’s returned `/sales.totals`, not locally guessed date math.
```

## Implementation order after approval

1. Update MENUfy API date parsing and `/sales` response shape.
2. Update `/orders` to use the same inclusive local date filtering.
3. Add complete realtime push events from POS, manual platform orders, order completion, and cash register payment.
4. Update integration docs with the exact rules and remixed-project guidance.
5. Verify using the current PUNJABI GHAR data: MENUfy should return ₹8,012 / 26 orders for dashboard basis and ₹7,792 / 25 paid-only.

Approve this plan and I’ll implement the MENUfy-side fixes.