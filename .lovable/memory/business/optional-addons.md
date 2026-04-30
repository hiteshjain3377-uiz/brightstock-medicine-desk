---
name: Optional Add-ons (separate from Pro)
description: WhatsApp Bill Sharing and E-Invoice Sharing are sold as separate add-ons, not bundled in Starter or Pro. Pricing managed by HeadAdmin in Plan Settings → Add-ons tab. Backed by addon_plans + store_addon_subscriptions tables, gated via useStoreAddons hook (key: whatsapp_bill, e_invoice). Existing Pro stores must purchase the add-on to use these features.
type: feature
---

**Tables**
- `addon_plans` (addon_key, duration_months, price, is_active) — managed by HeadAdmin
- `store_addon_subscriptions` (store_id, addon_key, addon_plan_id, end_date, payment_status)

**Catalog (src/lib/subscription-plans.ts)**
- `ADDON_CATALOG` lists `whatsapp_bill` and `e_invoice` with display name + description.
- `AddonKey` type is the source of truth.

**Gating hook**
- `useStoreAddons(storeId)` returns `{ activeAddons, hasAddon, isLoading }`. Use `hasAddon("whatsapp_bill")` to gate WhatsApp Billing UI, send-to-WhatsApp buttons, and the toggle in CafeSettings.

**HeadAdmin UI**
- `src/components/superadmin/AddonPlanSettings.tsx` mounted as the "Add-ons" tab inside `PlanSettings.tsx`.

**Client purchase UI**
- `src/components/subscription/AddonPurchaseSection.tsx` mounted on `SubscriptionPage.tsx` below the plan comparison. Uses the same UPI flow as plan checkout (creates a `pending` row to be verified by Super Admin).
