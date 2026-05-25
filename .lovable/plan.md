# Add Dashboard Image Slider & Reposition Order Types

## What changes

**Admin Dashboard (`src/components/cafe/CafeDashboard.tsx`)**
- In the current "Order Types" slot (right column of the first charts row, next to Revenue Trend), replace the Pie chart card with a new **Dashboard Banner Carousel** in **3:4 aspect ratio**.
- The "Order Types" pie chart card is NOT removed — it's relocated to the next row, taking the place that "Recent Orders" occupied (right column of the Hourly Distribution row). "Recent Orders" then becomes its own full-width row below.

Resulting dashboard order:
```text
[ KPI cards row (Revenue / Orders / Avg / Cash) ]
[ Revenue Trend (2/3)        | Dashboard Banner Slider (1/3, 3:4) ]
[ Hourly Distribution (2/3)  | Order Types pie (1/3) ]
[ Recent Orders (full width) ]
```

## Carousel behavior

Reuses the exact logic of `HeroBannerCarousel` (auto-slide every 4s, arrows on hover, dot indicators, fades). Only differences:
- Reads from a separate dataset (so the existing top hero banner on My Softwares tab stays independent).
- Container is `aspect-[3/4]` instead of `16:6`.

New file: `src/components/cafe/DashboardBannerCarousel.tsx`.

## HeadAdmin management

Under the existing **Hero Banners** tab in HeadAdmin (`HeroBannerManager.tsx`), add a second section card titled **"Dashboard Slider (3:4)"** below the existing "Hero Banners" card. Same upload/replace/toggle/delete/reorder UI as the existing one, but writes to the new dataset and recommends a 3:4 image.

No new tab is added — both sliders live on the same Hero Banner tab as separate sections.

## Backend

New table `menufy_dashboard_banners` mirroring `menufy_hero_banners`:
- `image_url text not null`
- `display_order int not null default 0`
- `is_active bool not null default true`
- standard id / created_at
- RLS: public read of active rows; HeadAdmin-only insert/update/delete (same policies pattern already used for `menufy_hero_banners`).

Images upload to the existing `menufy-store-logos` bucket with filename prefix `dashboard-banner-<timestamp>` (matches what HeroBannerManager already does — no new bucket needed).

A migration SQL file will be added under `docs/host-migrations/` and the migration will be run on the shared host (Cloud).

## Files touched

- New: `src/components/cafe/DashboardBannerCarousel.tsx`
- Edit: `src/components/cafe/CafeDashboard.tsx` (reorder rows, swap card)
- Edit: `src/components/head-admin/HeroBannerManager.tsx` (add a second manager section for dashboard banners)
- New: `docs/host-migrations/2026-05-25_menufy_dashboard_banners.sql`
- Migration via `supabase--migration` to create the table + RLS on the host

## Out of scope

- No change to the existing top hero banner shown on the My Softwares tab.
- No change to other dashboard cards (KPIs, charts) beyond repositioning.
- No design system / color token changes.

## Note on aspect ratio

You wrote "3:4" (portrait). I'll use `aspect-[3/4]`. If you meant landscape `4:3`, say the word before I build and I'll flip it.
