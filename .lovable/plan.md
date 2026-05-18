## Goal

Make the **Local plan** run the same MENUfy UI in the **browser**, but route all shop data (orders, menu, inventory, khata, customers, cash register, settings) to **IndexedDB on the user's device** instead of Supabase. Supabase is still used only for **login + subscription/license validation**. Server-only features get **hidden** for Local-plan stores. This is the Phase 1 browser-IndexedDB path described in the screenshot — the existing Tauri/SQLite path stays untouched as Phase 2.

## Architecture

```text
                ┌────────────────────────────┐
                │   React UI (unchanged)     │
                └─────────────┬──────────────┘
                              │ repos.orders.list(...)
                              ▼
                ┌────────────────────────────┐
                │  Data adapter (src/data)   │
                │  picks impl per store      │
                └──────┬──────────────┬──────┘
                       │              │
              storage_mode='cloud'    storage_mode='local'
                       │              │
                       ▼              ▼
              Supabase Postgres   IndexedDB (idb)
              (Starter / Pro)     (Local plan, this device)
```

Login + subscription checks always go to Supabase. Only domain data is forked.

## Scope of work

### 1. Store flag

- Add `storage_mode` column to `stores` (`'cloud' | 'local'`, default `'cloud'`).
- When a Local-plan subscription is activated for a store, set `storage_mode = 'local'`. When it expires/downgrades back to Starter/Pro, set it back to `'cloud'`.

### 2. Storage-mode resolver

- New `src/lib/storage-mode.ts`:
  - `getStorageMode(storeId)` — reads `stores.storage_mode` once, caches in memory + `localStorage` (`menufy:storage-mode:<storeId>`).
  - `useStorageMode(storeId)` React hook.
- New `src/data/index.ts` returns repos based on `getStorageMode()` instead of `__APP_TARGET__`:
  - `'cloud'` → `supabase/*` adapters
  - `'local'` → `indexeddb/*` adapters (new)
  - `__APP_TARGET__ === 'desktop'` keeps using `sqlite/*` (Phase 2, unchanged)

### 3. Data adapters (browser IndexedDB)

Extend the existing `idb`-based `src/lib/offline-db.ts` into a full per-store local database (`menufy-local-<storeId>`) with object stores for:

`orders`, `order_items`, `menu_items`, `menu_categories`, `inventory_items`, `inventory_movements`, `customers`, `khata_entries`, `cash_register_sessions`, `cash_register_movements`, `store_settings`.

Create matching adapters under `src/data/indexeddb/`:

- `orders.ts`, `menu.ts`, `inventory.ts`, `khata.ts`, `customers.ts`, `cashRegister.ts`, `settings.ts`

Each adapter exposes the same interface as the corresponding Supabase adapter (mirror what `src/data/types.ts` already defines for orders; add the rest).

### 4. Refactor existing Supabase calls behind repos

For the screens used by the Local plan, replace direct `supabase.from('orders')` etc. with `repos.orders.*`, etc. Done feature-by-feature:

1. Orders (already partly wired) — finish UI migration.
2. Menu management.
3. Inventory.
4. Khata / customers.
5. Cash register.
6. Store settings.

Auth, subscription, store profile, and admin login keep going to Supabase directly (they must, for license enforcement).

### 5. Hide server-only features for Local plan

Already partially handled by `LOCAL_HIDDEN_TABS` in `src/lib/subscription-plans.ts`. Add a runtime guard `useIsLocalStore(storeId)` and hide/disable: Scan & QR Order, Digital QR Menu, Multi-Store Management, HeadAdmin/SuperAdmin store-level analytics, WhatsApp Bill, E-Invoice — for any store whose `storage_mode === 'local'`, regardless of which build is running.

### 6. License check still online

Keep the existing `verify-local-license` edge function. Add a lightweight browser-side daily check: on app boot for a Local-mode store, call the edge function with the store id + license key from `store_subscriptions`. On success → cache `{ valid, expires_at }` in `localStorage` for 24h. On failure for more than 7 days → switch the store into a read-only "license expired" state (block writes in the IndexedDB adapters).

### 7. Backup / restore (browser)

Add Settings → "Export local data" (downloads a JSON dump of all object stores for that store) and "Import local data" (re-imports a JSON dump). This is the browser-equivalent of the SQLite `.db` file the user mentioned as an honest caveat.

## Out of scope (explicitly)

- No changes to Tauri/SQLite path (`src/data/sqlite/*`, `src-tauri/*`).
- No changes to Starter/Pro behavior — they keep writing to Supabase exactly as today.
- No new pricing/UI on the Subscription page (already done).
- No sync between IndexedDB and Supabase — Local plan is truly local. (If we ever want optional cloud-backup, that's a separate phase.)

## Migration order (one PR-sized step each)

1. `storage_mode` column + resolver + repo picker rewire (no behavior change yet; cloud stores keep working).
2. IndexedDB schema + orders adapter end-to-end + migrate Orders screen to `repos.orders.*`.
3. Menu adapter + migrate Menu Management.
4. Inventory adapter + migrate Inventory.
5. Khata + Customers adapters + migrate those screens.
6. Cash register adapter + migrate Cash Register.
7. Settings adapter + migrate Store Settings.
8. License daily-check + 7-day grace + read-only lockout.
9. Export / Import JSON backup in Settings.
10. Server-only feature guards (`useIsLocalStore`) across sidebar + page entry points.

Each step is independently shippable and verifiable in the browser before moving on.

## Technical notes

- Reuse the existing `idb` package already in `src/lib/offline-db.ts` — no new deps.
- Per-store DB name (`menufy-local-<storeId>`) keeps multi-tenant data cleanly separated if the same browser logs into more than one store.
- All UUIDs generated client-side via `crypto.randomUUID()` so IDs stay compatible with the Supabase schema shape.
- Timestamps stored as ISO strings, matching Supabase row shape, so the same UI types work.
- Adapters MUST be pure (no React imports) so they can be unit-tested with `fake-indexeddb` later.

## Deliverable for this first PR

Step 1 + Step 2 only:

- Migration: add `storage_mode` to `stores`.
- `src/lib/storage-mode.ts` + resolver wiring in `src/data/index.ts`.
- `src/data/indexeddb/db.ts` (schema) + `src/data/indexeddb/orders.ts`.
- Orders screen reads/writes through `repos.orders.*` for Local-mode stores; Cloud stores unchanged.
- Smoke test: flip one test store to `storage_mode = 'local'`, place an order in the browser, confirm it lands in IndexedDB and **not** in Supabase.

I'll come back for steps 3–10 in follow-up PRs so each one stays reviewable.
