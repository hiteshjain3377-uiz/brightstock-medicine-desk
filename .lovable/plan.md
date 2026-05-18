# Local Plan = 100% On-Device Data

## Goal
For stores on the **Local plan**, every feature on this list saves and reads from the browser's IndexedDB on the user's own device — nothing goes to Supabase except login + license check:

POS Billing · Order Management · Easy GST Billing · Analytics Dashboard · Inventory Management · Promo Codes & Discounts · Cash Register · Customer Dues (Khata) · Settings & Customization · Offline Mode · Basic Reports & Export · Combo & Occasion Menus · Item Variants & Modifiers

(Store Assistant AI + Priority Support stay server-side — AI needs the model gateway, support is a human channel. Both will be shown as "online-only" badges on Local plan.)

Starter / Pro stores are **not touched** — they keep using Supabase exactly as today.

## Approach

Extend the existing `src/data/` adapter pattern (already used for Orders) to every feature, then migrate each screen to call the adapter instead of `supabase.from(...)` directly. Adapter picks IndexedDB or Supabase per-store based on `storage_mode`.

```text
UI screen ──► getReposFor(storeId) ──► { cloud: supabase } OR { local: indexeddb }
```

## Phases (each phase = one shippable, testable unit)

**Phase 1 — Foundation (already done, verify only)**
- `storage_mode` column on `stores`
- IndexedDB schema in `src/data/indexeddb/db.ts`
- Orders adapter wired

**Phase 2 — POS / Billing / Orders / GST**
- Adapters: `menu_items`, `menu_categories`, `variants`, `modifiers`, `combos`, `bill_records`
- Migrate: POS screen, Bill view, GST billing, Order Management, Kitchen Display
- Outcome: ringing a bill on Local plan writes only to IndexedDB

**Phase 3 — Inventory + Stock**
- Adapter: `inventory_movements`, stock field on `menu_items`
- Migrate: Inventory Management page, auto-deduct on order

**Phase 4 — Customers + Khata (Dues)**
- Adapters: `customers`, `khata_entries`
- Migrate: Customer Management, Dues screens

**Phase 5 — Cash Register**
- Adapter: `cash_register`
- Migrate: Cash Register pages (admin + counter)

**Phase 6 — Promo Codes + Settings**
- Adapters: `promo_codes`, `settings` (key/value)
- Migrate: Promo management, Store Settings/Customization

**Phase 7 — Analytics + Reports + Export**
- Local analytics read directly from IndexedDB (orders, bills, cash)
- Excel/CSV export reads from IndexedDB
- Offline mode is automatic since there's no server dependency

**Phase 8 — UX guards**
- Hide/disable server-only tiles for Local stores (AI assistant, multi-store sync, SuperAdmin pushes)
- Settings → "Export local data" (JSON backup) + "Import local data"
- Banner on Local plan: "Data stored on this device only"

## Verification per phase
For each phase I'll:
1. Flip a test store to `storage_mode='local'`
2. Perform the feature action (create order, add stock, settle khata, etc.)
3. Open DevTools → Application → IndexedDB → `menufy-local-<storeId>` and confirm the row exists
4. Confirm Supabase table for that store got **no new row**

## Technical notes
- Same TypeScript types on both sides → no UI rewrites, only call-site swap (`supabase.from('x')` → `repos.x.list()`)
- IDs are client-generated UUIDs on Local plan
- Realtime subscriptions are no-ops on Local (single-device)
- Server-only features (AI, multi-store sync) check `storage_mode` and render a "requires cloud" state

## Scope of this single approval
Big. Roughly 6 new adapter files + edits to ~15–20 screens. I will do it **phase by phase** and report back after each phase so you can verify before I move on. I will not start Phase 3 until Phase 2 is confirmed working by you.

**Reply "go" and I'll start Phase 2 (POS / Orders / GST).**
