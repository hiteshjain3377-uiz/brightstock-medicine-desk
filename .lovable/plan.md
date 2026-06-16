# Repeat Customers Tab

New **Repeat Customers** tab in the Admin Dashboard sidebar, placed right after **Discounts**. Pro-only (same gating as Discounts).

## What the admin sees

### Top controls
- Date range filter: Today / 7 days / 30 days / Custom.
- Minimum-orders threshold input (default `2`) — defines who counts as a "repeat customer".
- Search by name or phone.
- Excel export (multi-sheet: Summary, Repeat Customers, Frequency Buckets, Lapsed).

### KPI cards
- Total Repeat Customers
- Repeat Rate % (repeat ÷ total unique customers)
- Revenue from Repeats
- Avg Orders per Repeat Customer
- Avg Spend per Repeat Customer
- New vs Returning split

### Frequency buckets
Cards: 2–3 orders, 4–6, 7–10, 10+. Clicking a bucket filters the table.

### Ranked customer table
Rank, Name, Phone, Total Orders, Total Spent, Avg Order Value, First Visit, Last Visit, Days Since Last Visit, Stamps, Membership. Sortable; default sort = Total Spent desc. Paginated.

### Lapsed / at-risk (collapsible)
Repeat customers who haven't returned in 30 / 60 / 90 days (three sub-tabs), each with last visit date and phone for re-engagement.

## Technical details

**New file:** `src/components/admin/RepeatCustomersReport.tsx`
- Props: `{ storeId: string }`.
- Queries `menufy_orders` for the store within the date range (status accepted/completed/paid/partial/due), groups in memory by `customer_phone`.
- Per customer: orderCount, totalSpent, firstAt, lastAt, AOV.
- Enrichment: `customer_stamps` and `customer_memberships` keyed by `(store_id, customer_phone)`.
- Repeat = `orderCount >= threshold`. Repeat rate = repeat ÷ unique in range.
- Lapsed uses lifetime last visit (independent of date filter).
- Excel export via existing `src/lib/excel.ts` `exportSheetsToExcel`.
- UI reuses the same Card / Table / date-range UX as `DiscountsReport.tsx`. Slim minimal design, no serifs.

**Edited file:** `src/pages/AdminDashboard.tsx`
- Add Lucide `Repeat` icon import.
- Insert nav item `{ id: "repeat-customers", label: "Repeat Customers", icon: Repeat }` immediately after the `discounts` item.
- Add `"repeat-customers"` to `PRO_ONLY_TABS`.
- Add `case "repeat-customers": return <RepeatCustomersReport storeId={storeData.id} />;` in the content switch.

## Out of scope
- No DB schema changes, no new edge functions.
- Read-only analytics — no edits to orders, stamps, or memberships.
- Outbound messaging to lapsed customers (possible follow-up).
