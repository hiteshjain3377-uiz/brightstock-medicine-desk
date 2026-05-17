# Data adapter layer

Goal: same React UI runs against two storage backends.

| Plan tier        | Adapter         | Storage                       |
| ---------------- | --------------- | ----------------------------- |
| Starter / Pro    | `./supabase/*`  | Supabase Postgres (cloud)     |
| Local            | `./indexeddb/*` | IndexedDB in the browser      |
| Local (future)   | `./sqlite/*`    | Real `.db` file via Tauri     |

## Current status (honest)

- `types.ts` — interfaces defined.
- `index.ts` — `repos` is a **stub Proxy that throws** if called. **No screen is wired through it yet.**
- Today every screen still calls `supabase.from(...)` directly, regardless of plan tier.
- The Local plan therefore behaves like Starter at the data layer. UI gating only:
  - Cloud-only tabs (QR Menu, Connected Add-ons) are hidden via `LOCAL_HIDDEN_TABS`.
  - A banner on the dashboard tells Local-plan customers that on-device storage is being rolled
    out per feature, so they're not misled.

## To make Local actually local (per feature)

For each feature (start with Orders as the pilot):

1. Implement `SupabaseOrdersRepo` in `src/data/supabase/orders.ts` — lift the existing
   `supabase.from("orders")` calls into it.
2. Implement `IndexedDbOrdersRepo` in `src/data/indexeddb/orders.ts` using `idb`
   (already in deps — see `src/lib/offline-db.ts` for the pattern).
3. In `index.ts`, replace the stub: pick adapter based on `useSubscriptionTier().isLocal`
   (or a `storage_mode` flag if we add one).
4. Refactor that feature's screens to call `repos.orders.list(...)` instead of
   `supabase.from(...)`.
5. Verify both modes round-trip end-to-end before moving to the next feature.

Doing all 15 features in one shot is high-risk for the live Starter/Pro app. One at a time keeps
regressions contained.
