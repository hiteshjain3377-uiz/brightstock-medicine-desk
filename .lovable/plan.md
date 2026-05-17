
## Current state

Edge functions live in the **Lovable Cloud** Supabase project (`lbewsqjhemkaifdfwebu`). Only 2 functions point at the SharedBackend host (`anetgvxlfdtyjdtzjmsa`):

- `receive-platform-order` ✅ uses `HOST_*`
- `migrate-menufy-to-host` ✅ uses `HOST_*`

All other 19 functions still use `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`, which resolve to the **old Lovable Cloud project**. That means:

- `send-store-otp` / `verify-store-otp` write OTPs and enqueue emails into the **old** project's `store_admin_otp` + `pgmq` queues
- `process-email-queue` (cron-driven) runs in the **old** project
- `auth-email-hook`, `send-transactional-email`, `handle-email-*`, `send-notification-email` — all old project
- `razorpay-create-order` / `razorpay-verify-payment` — read/write subscription + payment rows in old project
- `check-subscription-expiry` (cron) — old project
- `addon-*`, `menufy-api`, `menufy-webhook-dispatch`, `receive-hierarchy-data` — old project

## Why your OTPs arrive late

The frontend now talks to the **host** project for app data, but `send-store-otp` runs on the **old** project and writes the OTP into the **old** `store_admin_otp` table. The verify call (`verify-store-otp`) also runs on the old project — so OTP itself works, but:

1. The email is enqueued into the **old** project's `pgmq.auth_emails` queue
2. The `process-email-queue` cron on the old project is the only thing that drains it
3. If that cron is paused, throttled, or its Vault service-role secret is stale (key rotation), emails sit in the queue for minutes before being dispatched

This matches the symptom exactly: OTP eventually arrives, just late. It is a **dispatcher backlog on the old project**, not a code bug.

## Plan — two phases

### Phase 1 — Immediate fix for slow OTP (no migration needed)

Run on the **old Lovable Cloud project** (`lbewsqjhemkaifdfwebu`):

1. Re-run `setup_email_infra` against the old project. This is idempotent and refreshes:
   - the Vault secret `email_queue_service_role_key`
   - the `process-email-queue` pg_cron job
2. Check `email_send_log` for rows stuck in `pending` and confirm the cron is now draining within seconds.
3. Optionally bump throughput on the old project:
   ```sql
   UPDATE email_send_state SET batch_size = 50, send_delay_ms = 50 WHERE id = 1;
   ```

This alone should fix the late-OTP problem **today**, independent of the longer migration.

### Phase 2 — Migrate remaining edge functions to the host project

There are two valid strategies. Pick one:

**Option A — Keep edge functions on Lovable Cloud, just point them at the host DB (recommended, low risk)**

For every function in the list below, change `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` to `HOST_SUPABASE_URL` / `HOST_SERVICE_ROLE_KEY` (already configured as secrets), and rename every `.from("X")` to `.from("menufy_X")` for app tables, leaving `pgmq`, `email_send_log`, `email_unsubscribe_tokens`, `suppressed_emails`, `email_send_state`, `cron.*`, `vault.*` on the **host** project as well.

This requires running `setup_email_infra` once on the **host** project so the email queue, RPC wrappers, cron job and Vault secret exist there too.

**Option B — Actually redeploy functions inside the host Supabase project**

Not possible from Lovable today — Lovable deploys edge functions only into the Cloud project it manages. So Option A is the realistic path.

### Functions to update (Option A)

Email / OTP:
- `send-store-otp` → host, table `store_admin_otp`, `email_unsubscribe_tokens`, `email_send_log`, RPC `enqueue_email`
- `verify-store-otp` → host, table `store_admin_otp`
- `auth-email-hook` → host, RPC `enqueue_email`
- `send-transactional-email` → host, RPC `enqueue_email`, `email_send_log`, `suppressed_emails`, `email_unsubscribe_tokens`
- `process-email-queue` → host, RPCs `read_email_queue`, `delete_email_message`, `archive_email_message`, plus `email_send_log` / `email_send_state`
- `handle-email-suppression` → host, `suppressed_emails`, `email_send_log`
- `handle-email-unsubscribe` → host, `email_unsubscribe_tokens`, `suppressed_emails`
- `send-notification-email` → host
- `preview-transactional-email` → host (read-only)

Payments / subscriptions:
- `razorpay-create-order` → host, tables `menufy_subscription_orders`, `menufy_stores`, `menufy_subscriptions`
- `razorpay-verify-payment` → host, same tables + invoice tables
- `check-subscription-expiry` (cron) → host

Hierarchy / addons / API:
- `receive-hierarchy-data` → host
- `menufy-api` → host (and switch back to `menufy_*` tables)
- `menufy-webhook-dispatch` → host
- `addon-connect`, `addon-install`, `addon-revoke`, `addon-push`, `addon-inbound-inventory`, `addon-snapshot-tick` → host
- `_shared/addon-integration.ts` → host

### Prerequisites on the host project

Run on `anetgvxlfdtyjdtzjmsa` before flipping any function:

1. `setup_email_infra` (creates pgmq queues, RPC wrappers, cron job, Vault secret on host)
2. Migrate the email/OTP tables that today live only on the old project:
   - `store_admin_otp`
   - `email_send_log`, `email_send_state`, `suppressed_emails`, `email_unsubscribe_tokens` (created by step 1)
3. Migrate Razorpay-related tables: `menufy_subscription_orders`, `menufy_subscription_invoices`, plus any payment-history tables not yet on host.
4. Confirm secrets exist on host: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `LOVABLE_API_KEY`, `RESEND_API_KEY` (only those that the function actually uses).

### Cutover order (to minimise downtime)

1. Phase 1 (fix old project cron) — do first, ship today.
2. On host: `setup_email_infra` + create missing tables.
3. Switch OTP functions (`send-store-otp`, `verify-store-otp`, `auth-email-hook`, `send-transactional-email`, `process-email-queue`, `handle-email-*`) → redeploy → test signup OTP end-to-end.
4. Switch Razorpay + `check-subscription-expiry` → redeploy → run a sandbox checkout to confirm.
5. Switch addon + hierarchy + `menufy-api` + `menufy-webhook-dispatch` → redeploy → smoke-test addon push/install.
6. After 48 h with no regressions, leave the Lovable Cloud project's tables read-only; they are no longer the source of truth.

### Technical notes

- All function-level changes are mechanical: swap two env var names and prefix table names. No business-logic changes.
- `process-email-queue` is special: it must be re-registered with pg_cron on the host project (handled automatically by `setup_email_infra`).
- The `_shared/addon-integration.ts` helper is imported by several functions; update it once and redeploy each importer.
- Do **not** delete the old project's `process-email-queue` cron until all email-sending functions are flipped, otherwise any in-flight queue entries on the old project will never drain.

Shall I proceed with **Phase 1 (fix the OTP delay on the old project)** first, then start the function-by-function migration in the order above?
