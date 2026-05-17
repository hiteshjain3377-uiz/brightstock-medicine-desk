# Data adapter layer

Goal: same React UI runs against two storage backends.

| Plan tier        | Adapter         | Storage                             |
| ---------------- | --------------- | ----------------------------------- |
| Starter / Pro    | `supabase.from` | Supabase Postgres (cloud)           |
| Local (desktop)  | `./sqlite/*`    | SQLite file via Tauri `invoke()`    |

## Current status

- `types.ts` — full repo interfaces.
- `index.ts` — picks adapter by `__APP_TARGET__`:
  - **web build** → every repo throws on use (today's web screens call
    `supabase.from(...)` directly, so this is a safety net, not a runtime path).
  - **desktop build** (`npm run tauri:dev` / `npm run tauri:build`) →
    `repos.orders` is wired to the real SQLite adapter. Other repos still throw
    until each feature is migrated.
- `sqlite/tauri-bridge.ts` — thin wrapper over `db_query` / `db_execute` /
  `install_id` Tauri commands. Used by every `sqlite/*` adapter.
- `sqlite/orders.ts` — first real adapter. Reads, writes, updates, voids
  against the local `orders` + `order_items` tables.

## Migration recipe (per feature, once Orders is verified end-to-end)

1. Implement `SupabaseXRepo` in `src/data/supabase/x.ts` — lift the existing
   `supabase.from(...)` calls into it.
2. Implement `SqliteXRepo` in `src/data/sqlite/x.ts` (use `tauri-bridge`).
3. In `index.ts`, swap the `makeStub("x")` line for the real adapter on both
   targets.
4. Refactor the feature's screens to call `repos.x.foo(...)`.
5. Verify both modes round-trip before moving to the next feature.

## Desktop build (Phase 2)

```bash
npm run tauri:dev      # dev shell with hot reload of the web app
npm run tauri:build    # signed installers (icons + signing certs required)
```

License verification: `supabase/functions/verify-local-license` reads
`store_subscriptions` rows where `plan_type LIKE 'local_%'`. The desktop app
sends `{ install_id, license_key }`; first successful call binds the install
to the row via `install_id`.
