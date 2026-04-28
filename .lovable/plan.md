## Goal
When a store is created or its details are updated on the MENUfy spoke (this project), **all** store fields — primary owner, secondary owner, business WhatsApp, store WhatsApp, tagline, location, billing/GST/UPI, currency/country, etc. — must flow to the bisionn Hub's `stores` table so the Head Admin "View Profile" dialog shows live, complete data.

## Current state (verified)

**Spoke (this project) — `src/lib/superadmin-sync.ts`**
- `STORE_SYNC_FIELDS` only selects 11 columns: `id, name, slug, status, owner_name, email, address, contact_number, access_code, created_at, updated_at`.
- `syncStoreById()` is already wired into every place that creates/updates a store (CreateStoreDialog, CreateStore page, YourDetailsTab, CafeSettings, SubscriptionGate, HeadAdminDashboard, SubscriptionManagement) — so once the payload is widened, every existing trigger automatically benefits. No new call sites needed.

**Hub (bisionn / MENUfy project) — `supabase/functions/product-sync/index.ts`**
- The endpoints `sync-store-directory`, `sync-stores`, `sync-tickets`, etc. only **update counters** on `connected_products`. They do NOT upsert into `stores`.
- The single-record endpoint the spoke calls (`/stores`) does not exist yet on the Hub at all — it falls through to "Unknown action".
- The Hub's `public.stores` table already has every column we need (owner_*, second_owner_*, whatsapp_number, business_whatsapp_number, tagline, address, gst_percentage, upi_id, upi_name, menu_theme, etc.). **No Hub schema migration is required.**

So the fix is: (1) widen the spoke payload, (2) add a real upsert handler on the Hub.

---

## Plan

### Step 1 — Spoke: widen `STORE_SYNC_FIELDS`
File: `src/lib/superadmin-sync.ts`

Replace the 11-field constant with the full set so both `pushStore()` and `pushStoreDirectoryEntry()` POST the complete row. Fields to add:

- Owner contacts: `owner_email`, `owner_contact_number`, `owner_whatsapp_number`
- Secondary owner: `second_owner_name`, `second_owner_email`, `second_owner_contact_number`, `second_owner_whatsapp_number`
- Store contact: `whatsapp_number`, `business_whatsapp_number`
- Branding/profile: `tagline`, `logo_url`, `google_location_url`, `google_review_url`
- Location: `latitude`, `longitude`, `geo_fence_radius`
- Billing: `gst_percentage`, `takeaway_packing_charge`, `upi_id`, `upi_name`
- Currency/country: `currency`, `currency_code`, `currency_symbol`, `country_code`, `country_name`
- Menu/access: `menu_theme`, `menu_access_type`, `menu_access_radius`, `menu_open_time`, `menu_close_time`
- Misc: `email_verified`, `email_verified_at`

No other spoke files change — every existing call site of `syncStoreById()` will now push the full record.

### Step 2 — Hub: add real `stores` upsert handler
Project: **MENUfy** → `supabase/functions/product-sync/index.ts`

Add two new action branches before the final 404:

**a) `POST /stores`** (single-record from `pushStore`)
- Read `body.store`.
- If `body.action === "delete"` → delete by `id`.
- Else → `upsert` into `public.stores` keyed on `id`, mapping every field from the payload. Use `onConflict: "id"`.
- Log via `logSync(... "stores", "inbound", 1, "success")`.

**b) `POST /sync-store-directory` (already exists but only counts)** — extend it to actually upsert each entry from `body.directory[]` into `public.stores` (same upsert logic as above), keep the counter update.

Also make `sync-stores` (bulk) actually upsert each entry from `body.stores[]`.

The handler must defensively `pick` only known columns so unknown extras don't break the upsert; use a `STORE_COLUMN_ALLOWLIST` array matching Step 1's field list.

### Step 3 — Verify Head Admin dashboard already reads new fields
File: `src/pages/HeadAdminDashboard.tsx` — the "View Profile" dialog was updated last turn to render all sections (Primary Owner, Secondary Owner, Store Contact, Billing, Location, etc.). It already reads from `store.*` fields, so once the upsert succeeds, the dialog will display them. No further UI change needed.

### Step 4 — Backfill existing stores (one-time)
After deployment, trigger a one-time backfill from the spoke so existing stores get pushed with the wide payload:
- Run a small admin-only "Resync all stores" action OR have me run a one-shot script that calls `syncStoreById()` for every store in `public.stores` on the spoke. I'll include this as a button in `HeadAdminDashboard` (or run as an exec script) — your choice.

---

## Files to change

**This project (MENUfy spoke)**
- `src/lib/superadmin-sync.ts` — expand `STORE_SYNC_FIELDS`.

**MENUfy Hub project (bisionn)**
- `supabase/functions/product-sync/index.ts` — add `/stores` upsert handler, expand `/sync-store-directory` and `/sync-stores` to actually upsert.

No database migrations on either side. No changes to existing call sites.

---

## How to verify after deploy
1. Open a store → Settings → Your Details → change `business_whatsapp_number` and `second_owner_email` → Save.
2. Open Head Admin dashboard → three-dots → View Profile on that store → both new values appear.
3. Check `product_sync_logs` on Hub for a fresh `stores / inbound / 1 / success` row.

## Question for you (Step 4)
Do you want the one-time backfill done as:
- (A) A "Resync all stores" button in the Head Admin dashboard (you click it once), OR
- (B) I run a script in this session that loops through all stores and pushes them now?