# Razorpay Payment-Link Store Creation Flow

Goal: SuperAdmin (sibling software on the same host Supabase project) initiates store creation. The host backend creates a Razorpay payment link for **registration fee + selected subscription plan + selected add-ons**, emails it to the store owner via Razorpay's `notify.email`. On successful payment, a webhook provisions and activates the store.

Razorpay keys will be **added to the host Supabase project** (`NEW_HOST_SUPABASE_URL`) and **kept in `lbewsqjhemkaifdfwebu` as well** so existing in-app checkout (`razorpay-create-order` / `razorpay-verify-payment`) keeps working unchanged.

---

## 1. New secret (host project only)

- `RAZORPAY_WEBHOOK_SECRET` — generated in Razorpay Dashboard → Webhooks after we create the webhook URL.
- `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` — copy the same values currently on `lbewsqjhemkaifdfwebu` into the host project's Edge Function Secrets.

## 2. Host DB: pending-store table

New table on the **host Supabase project** (the one MENUfy + SuperAdmin both run on — not `lbewsqjhemkaifdfwebu`):

```
menufy_pending_store_payments
  id (uuid, pk)
  payment_link_id (text, unique)   -- Razorpay plink_xxx
  short_url (text)                 -- shareable link
  owner_email (text)
  owner_name (text)
  owner_phone (text)
  store_payload (jsonb)            -- name, address, country, currency, etc.
  plan_id (text)
  plan_duration_months (int)
  addon_ids (text[])
  registration_fee (numeric)
  plan_amount (numeric)
  addon_amount (numeric)
  total_amount (numeric)           -- what Razorpay charges (paise/100)
  currency (text, default 'INR')
  status (text)                    -- 'pending' | 'paid' | 'failed' | 'expired' | 'provisioned'
  razorpay_payment_id (text, nullable)
  created_store_id (uuid, nullable)
  created_by_software (text)       -- 'superadmin' (for audit)
  created_by_api_key_id (uuid, nullable)
  expires_at (timestamptz)
  created_at, updated_at, paid_at, provisioned_at
```

RLS: deny all to anon/authenticated. Only `service_role` (edge functions) reads/writes. GRANTs scoped to `service_role` only.

## 3. Edge Function: `create-store-payment-link` (host project)

Auth: requires `x-addon-api-key` header (reuses the existing add-on API key system documented in `addon-integration-architecture` memory) so only the SuperAdmin software can call it.

Body (from SuperAdmin):
```
{
  owner: { name, email, phone },
  store: { name, address, country, currency, ... },
  planId, durationMonths,
  addonIds: string[],
  registrationFee, planAmount, addonAmount
}
```

Flow:
1. Validate API key (existing helper); record `created_by_api_key_id`.
2. Validate inputs (Zod).
3. Compute `total_amount = registrationFee + planAmount + addonAmount`.
4. Insert row in `menufy_pending_store_payments` with `status='pending'`, `expires_at = now() + 7 days`.
5. Call Razorpay `POST /v1/payment_links` with:
   - `amount` (paise), `currency`
   - `customer.name/email/contact`
   - `notify: { email: true, sms: false }`
   - `reminder_enable: true`
   - `notes: { pending_id, plan_id, addon_ids, software: 'superadmin' }`
   - `callback_url` → host project public site (optional)
6. Persist `payment_link_id` + `short_url`, return both to SuperAdmin.

Result: Razorpay emails the link directly to the owner's Gmail. SuperAdmin also receives `short_url` so it can show/resend it from its own UI.

## 4. Edge Function: `razorpay-webhook` (host project)

Public endpoint (no JWT). Razorpay subscribes to `payment_link.paid` (and optionally `payment_link.expired`, `payment.failed`).

Flow:
1. Read raw body, verify `X-Razorpay-Signature` HMAC-SHA256 with `RAZORPAY_WEBHOOK_SECRET`. Reject on mismatch.
2. Parse event. For `payment_link.paid`:
   - Look up `menufy_pending_store_payments` by `payment_link_id` (idempotent — bail if already `provisioned`).
   - Mark `status='paid'`, store `razorpay_payment_id`, `paid_at`.
   - Provision store: insert into `stores` using `store_payload` + generated access code (reuse existing `generate_store_access_code` / `autofill_store_access_code` triggers).
   - Insert into `store_subscriptions` (plan, dates, amount, payment_status='completed', `upi_transaction_id = razorpay_payment_id`).
   - Insert add-on assignments for each `addon_id`.
   - Mark `status='provisioned'`, set `created_store_id`.
   - Trigger existing welcome / subscription-confirmation transactional email to the owner (using existing `send-transactional-email` on `lbewsqjhemkaifdfwebu` via fetch with `LOVABLE_API_KEY`, OR on host if email infra is mirrored — see Open Question #1).
3. For `payment_link.expired` / failed: mark `status='expired'|'failed'`. No provisioning.
4. Always return 200 after successful processing so Razorpay doesn't retry needlessly.

## 5. Razorpay Dashboard setup (one-time, manual)

- Webhooks → Add Webhook
  - URL: `https://<host-project-ref>.supabase.co/functions/v1/razorpay-webhook`
  - Secret: paste/generate, save into `RAZORPAY_WEBHOOK_SECRET`
  - Events: `payment_link.paid`, `payment_link.expired`, `payment.failed`

## 6. SuperAdmin-side integration (sibling software)

In SuperAdmin's "Create Store" flow:
1. Add a new "Send Payment Link" mode alongside existing direct creation.
2. Form collects owner email/phone/name + store details + plan + add-ons (reuse existing pickers).
3. Show computed breakdown: registration fee + plan + add-ons = total.
4. On submit, call host `create-store-payment-link` with the SuperAdmin add-on API key.
5. Show success state: "Payment link emailed to {email}" + copy-to-clipboard of `short_url` + a "Resend" action (re-calls the same endpoint or a future `resend-payment-link`).
6. Add a "Pending payments" list view on SuperAdmin that reads `menufy_pending_store_payments` (filterable by status) so admins can track and chase unpaid links.

## 7. What stays untouched

- `lbewsqjhemkaifdfwebu` (this Lovable Cloud project): all email functions, `razorpay-create-order`, `razorpay-verify-payment`, in-app `SubscriptionCheckout.tsx` flow — **unchanged**.
- No code edits to existing MENUfy subscription checkout — owners who self-upgrade inside MENUfy keep using the existing Razorpay Checkout modal.

---

## Open questions to confirm before I start coding

1. **Welcome email after webhook provisioning** — should the host webhook call the existing `send-transactional-email` on `lbewsqjhemkaifdfwebu` (cross-project HTTPS), or do you want a minimal local email send from the host using Resend directly?
2. **Currency** — restrict to INR only for now, or accept the store's selected currency (Razorpay supports INR + a limited set; non-INR needs International Payments enabled on your Razorpay account)?
3. **Add-on pricing source of truth** — should the host edge function recompute add-on prices from `menufy_addon_plans` (safer, ignores client-sent amounts) or trust the amounts SuperAdmin sends? I recommend recompute.
4. **Payment link expiry** — 7 days OK, or a different window?

Answer these and I'll implement.
