## Goal
Whatever you see in the **HeadAdmin → View Profile** dialog of a store in MENUfy must appear (and stay updated in real time) in the **SuperAdmin → Store Profile** dialog of the connected store.

## What is already correct in MENUfy (this project)

You don't actually need much here. The plumbing is already in place:

1. `src/lib/superadmin-sync.ts` already pushes ~30 fields per store via `STORE_SYNC_FIELDS` → `pushStore()` → SuperAdmin's `POST /functions/v1/product-sync/stores` endpoint. Fields included: tagline, slug, business_whatsapp_number, owner/secondary-owner blocks, address, lat/lng, geo-fence, GST, packing charge, UPI id/name, currency, country, menu theme/access, Google links, email_verified, etc.
2. `src/hooks/useSuperAdminAutoSync.ts` is mounted in `HeadAdminDashboard.tsx` and listens to realtime `postgres_changes` on `stores`. Any insert/update/delete is debounced and re-pushed automatically. A 60-sec periodic fallback also runs.
3. Direct edit paths (`CafeSettings`, `CreateStoreDialog`, `YourDetailsTab`, freeze/resume) all call `syncStoreById("head-admin", id)` immediately.

So MENUfy is **already broadcasting the full profile** to the connected SuperAdmin in real time.

## The one small change needed in MENUfy

Add `created_via` to the synced field list so the SuperAdmin can show the same "Created Via" value that appears in HeadAdmin's profile. (Everything else the HeadAdmin dialog renders is already in `STORE_SYNC_FIELDS`.)

**File:** `src/lib/superadmin-sync.ts`
- In the `STORE_SYNC_FIELDS` array, add `"created_via"` to the Identity block.

That's it for this project.

## What's actually broken — the SuperAdmin side

Based on your screenshots, the SuperAdmin "Store Profile" dialog only shows ~6 fields (name, email, contact, owner). It's ignoring the rich payload MENUfy is already sending. Two things must be fixed there:

1. The `stores` table in the SuperAdmin DB likely doesn't have columns for the extra fields, so `product-sync/stores` silently drops them on insert/update.
2. Even if columns existed, the profile dialog UI doesn't render them.

## Prompt to give the SuperAdmin (Hub) project

Paste this verbatim into the SuperAdmin project's chat:

---

> **Make the connected-store profile show every field MENUfy sends, in real time.**
>
> Context: A connected child product (MENUfy) pushes full store data to this SuperAdmin via `POST /functions/v1/product-sync/stores` (auth header `x-api-key`). The body shape is `{ store: { ...fields } }` and includes an `external_id` for upsert matching. We are dropping most fields. Fix end-to-end:
>
> **1. Database — extend the `stores` table**
> Add (nullable) columns if missing, matching MENUfy's schema:
> - Identity: `external_id text unique`, `slug text`, `status text`, `access_code text`, `created_via text`, `created_at`, `updated_at`
> - Owners: `owner_name`, `owner_email`, `owner_contact_number`, `owner_whatsapp_number`, `second_owner_name`, `second_owner_email`, `second_owner_contact_number`, `second_owner_whatsapp_number`
> - Store contact: `email`, `contact_number`, `whatsapp_number`, `business_whatsapp_number`
> - Branding: `tagline`, `logo_url`, `google_location_url`, `google_review_url`
> - Location: `address`, `latitude numeric`, `longitude numeric`, `geo_fence_radius int`
> - Billing: `gst_percentage numeric`, `takeaway_packing_charge numeric`, `upi_id`, `upi_name`
> - Currency/country: `currency`, `currency_code`, `currency_symbol`, `country_code`, `country_name`
> - Menu/access: `menu_theme`, `menu_access_type`, `menu_access_radius numeric`, `menu_open_time time`, `menu_close_time time`
> - Verification: `email_verified boolean`, `email_verified_at timestamptz`
>
> **2. Edge function — `product-sync/stores`**
> - Upsert by `external_id` (unique). On conflict, **update every column above** with the incoming value (use `coalesce(new, old)` only for fields you must preserve; otherwise overwrite so edits propagate).
> - Also accept `action: "delete"` with `store.external_id` and hard-delete the row.
> - Return `200` with `{ ok: true }` so the child stops retrying.
> - Log the payload key list on error so we can spot dropped fields.
>
> **3. RLS / Realtime**
> - `ALTER PUBLICATION supabase_realtime ADD TABLE public.stores;` so the SuperAdmin dashboard re-renders the profile dialog the moment MENUfy pushes an update.
>
> **4. UI — Store Profile dialog**
> Replace the current 6-field dialog with the full set, grouped exactly like MENUfy's HeadAdmin dialog: Store Information, Store Contact, Primary Owner, Secondary Owner, Location, Billing & Currency, Menu & Access, Verification, Timestamps. Render `—` for null/empty values. Subscribe the dialog to `postgres_changes` on `stores` filtered by `id=eq.${storeId}` so an open profile updates live.
>
> **5. Verify**
> - Edit the store in MENUfy HeadAdmin (e.g. change tagline, GST, owner phone). Within ~2 seconds the same value must appear in this SuperAdmin's Store Profile dialog without reload.
> - Confirm `created_via`, `business_whatsapp_number`, `country_name`, `currency_code`, `gst_percentage`, `upi_id` all render.

---

## Technical summary of MENUfy-side change
- Single edit: add `"created_via"` to `STORE_SYNC_FIELDS` in `src/lib/superadmin-sync.ts`. No new functions, no migrations, no UI changes — realtime auto-sync already covers every edit path.

Approve and I'll apply the one-line MENUfy change.
