# Discounts Tab — Admin Dashboard

Add a new sidebar tab **"Discounts"** between **Customers** and **Cash Register** that gives the store admin a full view of every order that received a discount, with original price and final (discounted) price shown side-by-side and a clear breakdown of who saved how much through which feature.

## What the tab shows

### 1. Top KPI cards (respects the current date filter)
- **Orders with Discount** — count
- **Total Original Value** — sum of `subtotal + tax` before any discount
- **Total Discount Given** — sum of all four discount columns
- **Total Collected** — sum of `total_amount` (post-discount)
- Four smaller cards broken down by source:
  - **Stamp Rewards** (`stamp_reward_discount`)
  - **Membership** (`membership_discount`)
  - **Milestone** (`milestone_discount`)
  - **Promo Code** (`promo_discount`)

Each source card shows: total amount given + number of orders that used it.

### 2. Filters bar
- **Date range**: Today / Last 7 days / Last 30 days / Custom (date picker)
- **Discount source** multi-select chips: Stamp · Membership · Milestone · Promo (any combination; default = all)
- **Customer phone / name search** (text input, debounced)
- **Excel export** button — downloads the currently filtered table

### 3. Side-by-side comparison table
Columns:
| Date | Order # | Customer (name + phone) | Original Price | Stamp − | Membership − | Milestone − | Promo − | Total Discount | Final Price | Saved % |

- "Original Price" = `subtotal + tax_amount` (the pre-discount payable)
- Each discount column shows the amount; zero values render as "—"
- "Total Discount" sums the four; rendered in destructive/red tone
- "Final Price" = `total_amount`; rendered in primary tone
- "Saved %" = total discount / original × 100, one decimal
- Row click expands to show order items (reuse existing order detail dialog if available)

### 4. Per-customer rollup (collapsible section below the table)
Aggregates the filtered rows by `customer_phone`:
- Customer · Orders · Saved via Stamps · Saved via Membership · Saved via Milestone · Saved via Promo · **Total Saved**
- Sortable by Total Saved (default desc) — answers "which customer saved the most".

## Data source
Single query against `menufy_orders` for `store_id = currentStore.id`, status in (`accepted`, `completed`, `paid`, `partial`, `due`), filtered by `created_at` in the chosen range, then in-memory filtered/grouped. Only rows where `(stamp_reward_discount + membership_discount + milestone_discount + promo_discount) > 0` are shown in the table (KPIs use the same set).

## Files to add / change

**New**
- `src/components/admin/DiscountsReport.tsx` — the whole tab (KPIs + filters + table + rollup + Excel export). Uses existing `useCurrency`, `formatMoney` from `src/lib/money.ts`, `exportToExcel` from `src/lib/excel.ts`, and shadcn `Card`, `Table`, `Tabs`, `Popover`, `Calendar`, `Button`, `Badge`, `Input`.

**Edited**
- `src/pages/AdminDashboard.tsx`
  - Add `{ id: "discounts", label: "Discounts", icon: Percent }` to `allNavItems` after `customers`.
  - Add a new `case "discounts":` in the content switch that renders `<DiscountsReport storeId={storeData.id} />`.
  - Treat it as Pro-only (add `"discounts"` to `PRO_ONLY_TABS`) so it follows the same locking rule as Customers/Analytics.

## Design system
Slim minimal (per project core). All colors via semantic tokens (`text-destructive` for discount given, `text-primary` for final price, `text-muted-foreground` for zeros/labels). No serif fonts. Excel filename: `discounts-{storeSlug}-{from}-to-{to}.xlsx`.

## Out of scope
- No edits to order data — read-only view.
- No changes to existing Customers / Analytics tabs.
- No new database tables, functions, or migrations — all four discount columns already exist on `menufy_orders`.
