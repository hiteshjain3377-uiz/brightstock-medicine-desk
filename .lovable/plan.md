## Fix: Full store profile sync from MENUfy HeadAdmin → SuperAdmin (one-shot)

### Diagnosis
MENUfy already pushes **every** store field your HeadAdmin profile shows. Verified in `src/lib/superadmin-sync.ts` (`STORE_SYNC_FIELDS` includes all owner, secondary owner, WhatsApp, billing, currency, location, menu access, and verification columns) and `useSuperAdminAutoSync` (real-time + 60s fallback + initial sync).

Only **name / email / contact / access_code** appear on SuperAdmin because:
1. SuperAdmin's `stores` table is missing the extra columns → upsert silently drops them.
2. SuperAdmin's `product-sync/stores` edge function only maps the 4 basic fields into the upsert payload.
3. SuperAdmin's Store Profile dialog only reads/renders those 4 fields and doesn't subscribe to realtime.
4. Subscription/billing block on SuperAdmin doesn't read the synced `subscriptions` row.

So the fix is **entirely on the SuperAdmin project**, plus a single one-shot backfill push from MENUfy after SuperAdmin is updated.

---

### Part A — Changes in THIS project (MENUfy)

Only one action, executed after SuperAdmin is upgraded:

1. **One-time backfill push.** Open HeadAdmin Dashboard once → the `useSuperAdminAutoSync` initial-sync already runs `pushStores` + `pushStoreDirectory` + `pushSubscriptions` for all rows with the full `STORE_SYNC_FIELDS`. No code change needed; just confirm the parent integration API key + URL are saved in HeadAdmin → Settings → Parent Integration.

   (Optional) Add a "Force full re-sync" button in HeadAdmin Settings that calls `pushStores`, `pushStoreDirectory`, `pushSubscriptions`, `pushTransactions` so you don't have to wait for the 60-second tick. I will add this button if you want.

No other MENUfy changes are required — the wire payload is already complete.

---

### Part B — Prompt to paste into the SuperAdmin Lovable project

Paste this verbatim into your SuperAdmin project chat:

> **Make the connected MENUfy store profile fully sync into our `stores` table and Store Profile dialog, in real time.**
>
> MENUfy is already POSTing full store payloads to our edge function `product-sync/stores` (single) and `product-sync/sync-stores` (bulk) using header `x-api-key`. Each `store` object includes these keys (all optional, but must be persisted when present):
>
> `id` (use as `external_id`), `name`, `slug`, `status`, `access_code`, `created_via`, `created_at`, `updated_at`,
> `owner_name`, `owner_email`, `owner_contact_number`, `owner_whatsapp_number`,
> `second_owner_name`, `second_owner_email`, `second_owner_contact_number`, `second_owner_whatsapp_number`,
> `email`, `contact_number`, `whatsapp_number`, `business_whatsapp_number`,
> `tagline`, `logo_url`, `google_location_url`, `google_review_url`,
> `address`, `latitude`, `longitude`, `geo_fence_radius`,
> `gst_percentage`, `takeaway_packing_charge`, `upi_id`, `upi_name`,
> `currency`, `currency_code`, `currency_symbol`, `country_code`, `country_name`,
> `menu_theme`, `menu_access_type`, `menu_access_radius`, `menu_open_time`, `menu_close_time`,
> `email_verified`, `email_verified_at`.
>
> Do all of the following in one migration + code change:
>
> 1. **Schema migration.** Add every missing column above to `public.stores` (use `text` for ids/strings, `numeric` for `latitude`, `longitude`, `geo_fence_radius`, `gst_percentage`, `takeaway_packing_charge`, `boolean` for `email_verified`, `timestamptz` for `email_verified_at`/`created_at`/`updated_at`). Keep existing `external_id uuid` (or `text`) unique key.
> 2. **Edge function `product-sync/stores` and `sync-stores`.** Replace the current narrow upsert with a generic one that whitelists every field above, maps incoming `id` → `external_id`, and upserts on conflict `external_id` updating ALL provided columns (use `Object.fromEntries` over the whitelist; do not drop unknown keys silently — log them). Also handle `{ action: "delete", store: { external_id } }`.
> 3. **Realtime.** `ALTER PUBLICATION supabase_realtime ADD TABLE public.stores;` and same for `public.subscriptions`.
> 4. **Store Profile dialog.** Render grouped sections: Store Contact (email, contact_number, whatsapp_number — fall back to business_whatsapp_number; email_verified badge), Primary Owner (owner_name/email/contact_number/whatsapp_number), Secondary Owner (second_owner_*), Location (address, lat/lng, google_location_url, geo_fence_radius), Branding (logo_url, tagline, google_review_url), Billing (gst_percentage, takeaway_packing_charge, upi_id, upi_name, currency_symbol/currency_code, country_name), Menu Access (menu_theme, menu_access_type, menu_access_radius, menu_open_time, menu_close_time). Subscribe to `postgres_changes` on `public.stores` filtered by the open store's id and re-fetch on UPDATE so the dialog updates live.
> 5. **Subscription block in the same dialog.** Query the latest row from the synced `subscriptions` table by `store_external_id` and show plan_type, payment_status, amount, start_date, end_date. Subscribe to realtime on that table too.
> 6. After deploy, return a short confirmation listing the new columns and the upserted-fields whitelist so I can verify.

---

### Part C — Verification checklist (after SuperAdmin deploys)

1. In MENUfy HeadAdmin → Settings → Parent Integration, click Save once (this re-fires `notifySyncConfigUpdated` and triggers full sync).
2. Open SuperAdmin → Store Directory → View Profile on QAMELL — every field from your screenshot should now appear.
3. Edit any owner field in MENUfy HeadAdmin → SuperAdmin dialog should update within ~2 seconds (realtime) or 60s (fallback).

### Optional follow-up I can do in MENUfy
- Add a "Force full re-sync now" button in HeadAdmin → Settings (skips the 60s wait).
- Add `pushStore(...)` calls on every direct store edit in HeadAdmin (currently relies on Postgres realtime, which already works but a direct call removes any latency).

Tell me if you want either of those added; otherwise no MENUfy code changes are needed and the SuperAdmin prompt above is the entire fix.