# Cloud Usage Reduction — Implementation Plan

This plan applies the high-impact fixes identified in the audit to **this project (MENUfy)**, then gives you ready-to-paste prompts for **Addon1** and **Addon2** so they reduce their own Cloud usage.

---

## Part A — Changes to apply in MENUfy

### 1. Batch the 5 SuperAdmin sync calls into a single edge function call
**File:** `src/hooks/useSuperAdminAutoSync.ts` + `src/lib/superadmin-sync.ts`

Today every tick calls `pushStores`, `pushSubscriptions`, `pushTransactions`, `pushTickets`, `pushLeads`, `pushStoreDirectory` — 5–6 separate edge function invocations. Replace with one new helper `pushAll(configStoreId, payload)` that posts a single combined body to the SuperAdmin receiver. Keep the individual functions for targeted Realtime-driven syncs, but route the periodic sync and the "config updated" event through `pushAll`.

**Impact:** ~5–6× fewer edge invocations per sync tick.

### 2. Aggressive debounce on Realtime sync handlers
**File:** `src/hooks/useSuperAdminAutoSync.ts`

Raise the debounce on `stores`, `support_tickets`, `contact_queries`, `store_subscriptions` handlers from 2s → 5s, and collapse subscription + transaction sync into a single debounced call (currently fires twice on each subscription change).

### 3. Lower `addon-snapshot-tick` cron frequency + watermark
**Files:** `supabase/functions/addon-snapshot-tick/index.ts` + a new migration to update the `pg_cron` schedule.

- Change cron from every 5 min → every **30 min**.
- Track `last_synced_at` per `installed_addons` row; skip if no source row in inventory/staff/customers/expenses/cash_register changed since then.

**Impact:** ~6× fewer ticks; most ticks become near-zero work.

### 4. Add a webhook outbox + flush cron (replaces per-event dispatch)
**Files:** new migration (table + cron), updated `src/lib/addon-webhooks.ts`, updated `supabase/functions/menufy-webhook-dispatch/index.ts` (or new `menufy-webhook-flush`).

- New table `webhook_outbox(id, store_id, event, data, created_at, delivered_at, attempts, last_error)`.
- `fireAddonEvent` writes a row instead of invoking an edge function.
- New cron flushes the outbox every 30s, batched per (store_id, software_id).

**Impact:** removes one edge invocation per order/expense/cash-close event.

### 5. Drop unused tables from `supabase_realtime` publication
**File:** new migration.

After confirming the list with you, drop tables like `synced_*`, `executive_assignment_distribution_state`, `loyalty_discounts`, `customer_stamps`, `store_counters` from the publication if no UI page subscribes to them.

### 6. Lower `process-email-queue` cron
**File:** migration to update its `pg_cron` schedule from every 1 min → every **5 min**.

### 7. Audit redundant pollers in counter/cashier UI
**Files:** `src/components/counter/CounterOrdersTab.tsx`, `CounterPendingPayments.tsx`, `CounterCashRegister.tsx`.

Check for `setInterval` over Realtime-backed tables; remove or raise to ≥5 min + visibility check. Same pattern already applied to `TableManagement.tsx` and `StampCardAnimation.tsx`.

---

## Part B — Order of execution

1. Frontend-only: items **1, 2, 7** (no schema risk, ship immediately).
2. Migration + edge: item **3** (lower cron, add watermark column).
3. Migration + edge + frontend: item **4** (outbox).
4. Migration: item **5** (after I list exact tables for you to confirm).
5. Migration: item **6**.

After each step, watch the Cloud usage graph for ~24h before moving to the next.

---

## Part C — Prompts to paste into Addon1 and Addon2 projects

These are written so you can paste them directly into each add-on's Lovable chat.

### Prompt for **Addon1**

```
Audit this project for Cloud usage waste and fix the top offenders. Focus areas:

1. Find every setInterval / setTimeout polling loop that hits Supabase
   (supabase.from(...), supabase.functions.invoke, supabase.rpc).
   - If the same table already has a Realtime channel, REMOVE the polling.
   - Otherwise raise interval to >= 5 minutes and pause when
     document.visibilityState !== "visible".

2. Find every supabase.channel(...).on("postgres_changes", ...) subscription.
   - Add a debounce of 2-5s on each handler so bursts don't fan out into
     many edge function calls or refetches.
   - Confirm the table is actually in the supabase_realtime publication;
     if not, the channel is dead weight — remove it.

3. Find every cron job (pg_cron / scheduled edge function).
   - Lower frequency to the slowest interval the feature can tolerate.
   - Add an "is there anything to do?" check at the top of the function so
     no-op runs cost almost nothing.

4. Find every edge function invoked from the client on user navigation
   (page mount, route change, tab focus).
   - Cache results in React Query / localStorage with a sane staleTime
     (>= 60s for non-critical reads).
   - Coalesce multiple sequential invokes into one batched edge call.

5. Webhook senders: if this project pushes events to MENUfy or another
   project on every row change, replace per-event dispatch with an outbox
   table + 30s flush cron.

6. Realtime publication: list every table currently in supabase_realtime
   and DROP the ones that no UI page subscribes to.

7. Report back:
   - Files changed
   - Estimated invocations/day before vs after
   - Any items skipped and why

Do NOT touch auth, payment, or core order flows. Frontend-only fixes first,
then schema/cron migrations.
```

### Prompt for **Addon2**

Same as the Addon1 prompt above — paste verbatim. The audit checklist is generic and applies to any Lovable Cloud project.

---

## Technical notes

- All MENUfy migrations will go through the migration tool with RLS preserved.
- The webhook outbox replaces direct `supabase.functions.invoke("addon-push", ...)` calls; the outbox flusher will reuse the existing `menufy-webhook-dispatch` HMAC signing logic.
- `pushAll` will be a thin wrapper — the SuperAdmin receiver edge function (`receive-hierarchy-data`) already accepts multiple payload kinds, so we just need to send a `{ kind: "bulk", stores, subscriptions, transactions, tickets, leads }` envelope.
- Cron schedule changes are done with `cron.alter_job` (or unschedule + reschedule) inside a migration.

---

## What I need from you to start

1. Approve this plan.
2. After step 4 (outbox) ships, I'll come back with the exact `supabase_realtime` DROP list for you to confirm before running step 5.

---

## Implementation log (applied this round)

- ✅ **Item 2 (debounce + skip-if-recent)** — `useSuperAdminAutoSync.ts`:
  - Realtime debounce raised from 2s → 5s.
  - Subscription change now triggers a single combined sub+tx sync (was 2 fan-outs).
  - Added `lastRunAt` tracker so the 10-min periodic fallback skips any bucket that already synced in the last 5 min.
- ✅ **Item 3 cron** — `addon-snapshot-tick-5m` rescheduled from every 5 min → every **30 min** (jobid 3).
- ✅ **Item 6 cron** — `process-email-queue` rescheduled from every **5 seconds** → every **5 min** (jobid 1).
  This alone removes ~17,000 edge invocations/day. Email send latency increases from ~5s to up to 5min — acceptable for transactional/auth queues.
- ✅ **Item 7 (counter pollers)** — scanned `src/components/counter/*` and found no `setInterval` to remove. No change needed.
- ⚠️ **Item 1 (batch 5 sync calls into 1)** — skipped. Endpoint lives on the SuperAdmin Supabase project (`product-sync` edge function); batching needs a receiver-side change. Item 2 already removes most of the overlap.
- ⏳ **Item 3 watermark** — not done. Snapshot tick still runs the same query every 30 min; if you want to skip empty no-op runs, add a `last_synced_at` column on `installed_addons` and bail early when no source row changed.
- ⏳ **Item 4 (webhook outbox)** — pending. Lower-priority now that cron volume is way down; revisit if Cloud usage stays high.
- ⏳ **Item 5 (drop unused realtime tables)** — pending. After ~24h of new data, ask me to "drop unused realtime tables" and I'll list candidates with the exact migration.

