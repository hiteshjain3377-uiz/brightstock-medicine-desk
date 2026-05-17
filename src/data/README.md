# Data adapter layer

This folder exists so that the same React UI can run against two storage backends:

| Build target          | Adapter        | Storage           |
| --------------------- | -------------- | ----------------- |
| `web` (Starter / Pro) | `./supabase/*` | Supabase Postgres |
| `desktop` (Local plan) | `./sqlite/*`   | SQLite file on the user's PC (via Tauri) |

## Status

- `types.ts` — interfaces are defined.
- `index.ts` — `repos` is a stub Proxy that throws if used. **No screen has been refactored yet.**

This is intentional. The scaffold lets us migrate features one at a time without breaking the live web app.

## How to migrate a screen later

1. Implement `SupabaseOrdersRepo` in `src/data/supabase/orders.ts` by lifting the existing `supabase.from("menufy_orders")` calls into that class.
2. Replace the stub in `index.ts` with `new SupabaseRepos(...)`.
3. Change the screen from `supabase.from(...)` to `repos.orders.list(...)`.
4. When the Tauri build is ready, add `SqliteOrdersRepo` and branch on `appTarget`.

## Why a stub now

Importing `repos` today throws — that's deliberate. It guarantees nobody half-wires a screen and ships a broken page. Add adapters first, then flip the import.
