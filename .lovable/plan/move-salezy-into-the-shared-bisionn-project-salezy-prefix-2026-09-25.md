# Move SALEzy into the shared Bisionn project (salezy_ prefix)

## What you get
One SQL file you paste into the SQL Editor of the shared Bisionn project (where the menufy_, glamup_, acc_ and markin_ tables live). It creates everything SALEzy needs with the `salezy_` prefix, and it will not touch the other softwares.

## Decisions (from your answers)
- Prefix: `salezy_` for tables, `salezy-` for storage folders
- Structure only: no current records are copied
- Functions, triggers and security rules also get the `salezy_` prefix
- The shared project's keys get entered again through the secure form

## Steps
1. **Update keys.** Open the secure form for NEW_HOST_SUPABASE_URL, NEW_HOST_PUBLISHABLE_KEY and NEW_HOST_SERVICE_ROLE_KEY.
2. **Write one full SQL file**: `docs/host-migrations/salezy_full_install.sql`. It is safe to run more than once. Sections:
   - All ~59 tables recreated as `salezy_<name>`, e.g. `salezy_stores`, `salezy_orders`, `salezy_order_items`, `salezy_customers`, `salezy_catalog_items` and so on, with the same columns, defaults, unique keys and links, where each link points to another `salezy_` table
   - Added features from `docs/host-migrations/*`: dues/khata, wallet, invoice settings, address breakdown, counter expenses, cash register business day, order tickets, edit history, store hold
   - Functions renamed, e.g. `salezy_apply_wallet_transaction`, `salezy_credit_customer_stamp`, `salezy_revert_customer_stamp`, `salezy_apply_customer_due`, `salezy_generate_store_slug`, `salezy_deduct_stock_on_order`, `salezy_update_updated_at`, plus all triggers rewired to them
   - Access permissions and security rules on every table, matching how the menufy_ tables work
   - Live updates turned on for orders and reservations
   - Storage folders: `salezy-store-logos` (public), `salezy-software-logos` (public), `salezy-bills`, `salezy-employee-faces`, each with its own access rules
   - Email queue pieces are shared across softwares, so they are skipped if they already exist
   - A final `NOTIFY pgrst, 'reload schema'`
3. **Point the app at the new names.**
   - Every `SALEzy_*` table and `SALEzy-*` folder reference in the app becomes `salezy_*` / `salezy-*`
   - Every renamed function call is updated too, including the local and demo mode lists
   - The same changes go into the server functions that talk to the shared project
4. **Update the docs list** in `docs/host-migrations/README.md` so this file is the one to run.
5. **Check it.** Confirm the app still builds. Search for any leftover `SALEzy_` names.

## Technical details
- Table definitions come from the live schema of this project, read directly, plus `000_pre_baseline_base_tables.sql` and the dated migration files, merged into their final state.
- Old names like `menu_items` and `cafe_tables` are mapped to the retail names the code uses now, like `catalog_items` and `store_tables`, following `migrate-to-new-host/tables.ts`.
- Everything uses `CREATE ... IF NOT EXISTS`, `DROP POLICY IF EXISTS` and `CREATE OR REPLACE`, and runs in order of dependencies so it works the first time.
- The one-time copy functions (`migrate-menufy-to-host`, `migrate-to-new-host`) stay as they are, since no data is being copied.

## Your part afterwards
Paste the SQL file into the shared project's SQL Editor and run it once.
