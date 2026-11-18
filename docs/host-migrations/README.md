# Host Supabase Migrations

This folder is the **source of truth** for the host Supabase project's schema.
Every backend change Lovable makes from now on lives here as a dated, idempotent
SQL file. To bring up a fresh Supabase project as a host, run the files in this
folder **in order, top to bottom**.

All files are **idempotent** — safe to re-run.

## How to run

1. Open the Supabase SQL Editor for the target project.
2. Paste each file in order and execute.
3. Done.

## Run order

For strip/pack and loose medicine selling, apply `2026-11-13_salezy_medicine_packaging.sql` to the connected store service. Until then, medicines with more than one unit per pack cannot be saved (entries are kept) and everything else works as before.

For country-managed signup states, apply `2026-11-01_salezy_signup_states.sql` to the connected SALEzy store service before saving state lists. Both signup pages retain Store GST No. and State in the existing store details; paid signups retain these values in their pending signup payload too. This project's Cloud database does not contain these connected-service tables, so the update is supplied here rather than applied to an unrelated database.

For an existing connected SALEzy store service, apply `2026-10-31_salezy_variant_dates.sql` to enable independent variant MFG/expiry dates. This is an external-host update; it is not applied by this project's Cloud tools. Existing grants and policies are unchanged.

| # | File | Date | Purpose |
|---|------|------|---------|
| 8 | `2026-11-01_salezy_signup_states.sql` | 2026-11-01 | Country-owned state options and existing store GST/address fields for signup. |
| 1 | `000_baseline.sql`         | 2026-05-17 | Consolidated schema baseline (customer dues, orders/bill_records dues columns, ledger, RPC). |
| 2 | `000_baseline_buckets.sql` | 2026-05-17 | Storage buckets + RLS (`store-logos`, `bills`, `software-logos`, `employee-faces`). |
| 3 | `2026-05-18_local_plan_types.sql` | 2026-05-18 | Allow `local_3` / `local_6` / `local_12` in `SALEzy_store_subscriptions.plan_type`. |
| 4 | `2026-05-18_virtual_wallet.sql` | 2026-05-18 | Virtual Wallet add-on: `wallet_balance` + `wallet_link` on `SALEzy_customers`, `SALEzy_customer_wallet_transactions` table, `apply_SALEzy_wallet_transaction` RPC, seeded plans. |
| 5 | `2026-05-18_addon_combo_price.sql` | 2026-05-18 | Add `addon_combo_price` to `SALEzy_head_admin_settings` — combo bundle price applied when customer selects all 4 add-ons at checkout. |
| 6 | `2026-05-18_wallet_module_toggle.sql` | 2026-05-18 | Add `wallet_enabled` boolean on `SALEzy_stores` — Virtual Wallet module toggle on store Settings → Modules. |
| 7 | `2026-05-18_wallet_rpc_v2.sql` | 2026-05-18 | Rewrite `apply_SALEzy_wallet_transaction` to accept `_store_id` + `_customer_phone` (auto-creates customer) and adds `customer_phone/customer_name/counter_name/order_number` columns to `SALEzy_customer_wallet_transactions`. |

> Add new rows above this line as `YYYY-MM-DD_<feature>.sql` files are added.

## Shared Bisionn project (current)

Run **only** `salezy_full_install.sql` in the shared project's SQL Editor. It merges every file
above into one script using the lowercase `salezy_` prefix for tables and functions and
`salezy-` for storage folders. The app now reads and writes these names.

## What is NOT in this folder (yet)

The very first host bootstrap (creating `SALEzy_orders`, `SALEzy_bill_records`,
`SALEzy_customers`, `SALEzy_software_*`, federation tables, etc.) was done via
ad-hoc prompts before this folder existed. If you are setting up a **brand-new
empty Supabase project**, run those original bootstrap prompts first:

- `docs/accountancy-app-bootstrap-prompt.md`
- The salon / SALEzy host bootstrap prompts you previously ran

Then run everything in this folder.

If/when you ask, the next iteration can include a `00_bootstrap.sql` that
captures the full original host schema as well — just say the word.

## Lovable's commitment going forward

Every time Lovable makes a backend change:

1. Apply it to Lovable Cloud (auto).
2. Write an idempotent SQL file here: `YYYY-MM-DD_<feature>.sql`.
3. Add a row to the table above.
4. End the chat reply with a clear callout naming the file to run on the host.

This means **at any point** you can swap to a different Supabase project by
running the files in this folder top-to-bottom.

## MEDIco (current)
Run only `medico_full_install.sql` in the shared project's SQL Editor. It contains every SALEzy-era change plus all pharmacy updates, renamed to `medico_` tables/functions and `medico-` storage folders; it never touches `salezy_`, `menufy_` or `crm_` items.

Then run `2026-11-18_medico_split_payments.sql` (adds the Cash/UPI/Card split-payment breakdown and the guarded partial-due split collection). Until it is applied, Split Payment shows a setup message and records nothing; the single-method payments keep working.
