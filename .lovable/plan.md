# Cloud Usage Audit & Reduction Plan

Your current usage breakdown (last 7 days):
- **Compute 81%** ← main offender
- **Network 15%**
- Database server 4%, Live updates 0%, Storage 0%, DB storage 0%

"Compute" on Lovable Cloud = time spent running Edge Functions + background work + Realtime + the API/PostgREST layer. Below is what I found in your codebase that is most likely driving this, ranked by impact.

---

## Top compute drains found

### 1. SuperAdmin Auto-Sync runs forever, every 60s, on every dashboard tab
`src/hooks/useSuperAdminAutoSync.ts` (line 160)
- A `setInterval` fires `syncAll()` every **60 seconds** for every open HeadAdmin/SuperAdmin tab.
- `syncAll()` calls **5 sync edge functions** (stores, subscriptions, transactions, tickets, leads) on each tick.
- Plus it also has a Realtime channel subscribed to `stores`, `store_subscriptions`, `support_tickets`, `contact_queries` — every DB change triggers another sync edge call.
- Net effect: with one admin tab open 24/7 → ~7,200 edge invocations/day just from the timer. This is almost certainly your #1 compute cost.

**Fix options:**
- Increase the fallback interval to 5–10 minutes (or remove it entirely; Realtime already covers normal cases).
- Pause the timer when the tab is hidden (`document.visibilityState !== 'visible'`).
- Debounce the realtime handlers more aggressively (current 3s on transactions, none on others).

### 2. TableManagement polling every 60s
`src/components/cafe/TableManagement.tsx:328` — `setInterval(fetchTables, 60000)` runs on top of an existing Realtime channel for `tables` and `reservations`. The polling is redundant.

**Fix:** remove the 60s polling; Realtime already syncs the table.

### 3. StampCardAnimation polling every 5s
`src/components/digital-menu/StampCardAnimation.tsx:304` — polls every **5 seconds** as a Realtime fallback. On a busy QR menu day this fires constantly across many customer phones.

**Fix:** raise to 20–30s, or only start polling after Realtime has actually failed (not preemptively).

### 4. Realtime publication is broad
You've added many tables to `supabase_realtime`: `orders`, `stores`, `store_subscriptions`, `customer_feedback`, `support_tickets`, `contact_queries`, `synced_*` (5 tables), `connected_products`, `synced_stores`, `loyalty_discounts`, `customer_stamps`, `store_counters`, `executive_assignment_distribution_state`. Even with 0% on the "Live updates" line, every change still flows through the realtime broker and the API/PostgREST decoders, which counts under Compute.

**Fix:** Drop tables from `supabase_realtime` that aren't actively subscribed by a UI page anymore. Likely candidates to review: `synced_*` tables, `executive_assignment_distribution_state`, `loyalty_discounts`.

### 5. Cron job(s)
`supabase/functions/check-subscription-expiry/index.ts` is scheduled via `pg_cron` (daily — fine). The `process-email-queue` and `addon-snapshot-tick` functions may also be scheduled. Daily/hourly cron is cheap; if any are sub-hourly, lower the frequency.

### 6. Edge functions invoked from the app
Likely high-frequency callers worth checking server logs for:
- `menufy-api` / `menufy-webhook-dispatch`
- `addon-push`, `receive-hierarchy-data`, `receive-platform-order`
- `process-email-queue`

If any of these are invoked from the auto-sync loop above, they multiply the cost.

---

## Other notable but smaller items
- `KitchenDisplay` and `HeroBannerCarousel` use intervals — these are local UI timers (no network), so they don't affect Cloud cost. Leave them.
- `OfflineIndicator` polls every 5s but only IndexedDB — no Cloud cost.

---

## Recommended changes (in priority order)

1. **`src/hooks/useSuperAdminAutoSync.ts`** — change fallback `setInterval` from 60s to 10 minutes; pause when tab hidden; add a debounce to the stores/tickets/leads realtime handlers (1–2s).
2. **`src/components/cafe/TableManagement.tsx`** — delete the 60s `setInterval(fetchTables, …)` (Realtime already handles it).
3. **`src/components/digital-menu/StampCardAnimation.tsx`** — raise polling from 5s to 30s, and only start it after a confirmed realtime failure.
4. **Migration** — `ALTER PUBLICATION supabase_realtime DROP TABLE …` for tables no longer consumed by any UI subscription (will confirm exact list before writing the migration).
5. **Audit edge function logs** — pull recent logs for `menufy-api`, `menufy-webhook-dispatch`, `process-email-queue`, `addon-push` to see which ones are invoked the most and trim the loudest one.

Each of these is a small, isolated change. Doing #1 alone should drop Compute significantly.

---

## Things NOT to change
- Daily cron (`check-subscription-expiry`) — cheap and necessary.
- Order/kitchen Realtime channels — core product UX.
- Auth, payment, OTP, invoice email flows — already lazy/event-driven.

---

## What I'll do on approval
Apply changes 1–3 directly (frontend only, no schema risk), then come back with a list of realtime tables to drop in a migration after confirming with you which ones are safe.
