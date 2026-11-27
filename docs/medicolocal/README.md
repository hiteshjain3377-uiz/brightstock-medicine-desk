# MEDIco Local — medicolocal migration package

## Status: software-only platform routing and Head Admin activated; paid signup and desktop release remain gated

The app now always routes platform records to `medicolocal_*` through the verified Cloud bridge. Real Head Admin login, dashboard/tab reads, unchanged company-settings save/readback, public homepage and denied cross-product/anonymous requests were checked on 2026-11-27. Only login, platform data, banner management, Head Admin password change and Head Admin website-image upload services are accepted. Unverified recovery, signup/payment, licence and store-upload services stay blocked; old services, buckets and records are not fallbacks. See `ISOLATION-AUDIT.md` for coverage and remaining limits.

This is a **fresh, separate installation**, as requested. It never copies or changes an existing MEDIco, MENUfy, SALEzy or CRM store. No existing-store copy script is included.

The PostgreSQL installation below is complete for the **new Local-only online platform schema** defined in this package and passes fresh/repeat installation tests. It is not a replacement for the pharmacy computer's SQLite database or a claim that all desktop/payment/onboarding release gates are finished.

Unaccepted prefixed service sources remain **staged compatibility sources**. Their release gate is retained; do not enable the global release flag to bypass it. Accepted Head Admin services use the shared host exclusively and are deployed individually. Namespace isolation is unconditional and separate from service acceptance.

## Two databases, two responsibilities

| Location | Stores |
|---|---|
| Shared PostgreSQL project | Store accounts, Head Admin/company information, Local prices/subscriptions/licence metadata, registration payment requests, public homepage content, enquiries and platform support |
| Pharmacy computer: `data/medicolocal.db` | Medicines, packing/batches/expiry, stock/receipts/movements, customers, bills/lines/tax/payment snapshots, cash/dues, local settings, Daily Stock records and audit/history |

No new online pharmacy orders, catalog, customers, wallets, stock, cash, expenses, pharmacy bill-file, biometric or backup buckets are created.

## Files and install order

1. Back up the shared project through your usual database backup process. This package does not export your database.
2. Review/run `medicolocal_preflight.sql` if you want an inventory of old/new resources; it is read-only and does not display account passwords or store data.
3. Run **`medicolocal_platform_install.sql`** in your shared project's SQL editor. It creates 20 `medicolocal_` platform tables and only `medicolocal_` database functions/triggers/indexes. It is safe to re-run: default prices/section settings are not overwritten. Its `DROP TRIGGER/POLICY` statements replace only its own new namespace's rules, never another product's rules or records.
4. Initialise a Head Admin row and a signup password using `bootstrap-admin.mjs` on your secured computer. Set these privately in that computer's environment, not in source or chat:
   - `MEDICOLOCAL_HOST_URL`
   - `MEDICOLOCAL_HOST_SERVICE_ROLE_KEY` (your external host's server key, not a browser key)
   - `MEDICOLOCAL_ADMIN_ACCESS_CODE`
   - `MEDICOLOCAL_ADMIN_PASSWORD`
   - `MEDICOLOCAL_SIGNUP_PASSWORD`
   - `MEDICOLOCAL_REGISTRATION_FEE` (set your actual current fee; the schema/bootstrap fallback is 0, not a paid-launch price)
   Then run `node bootstrap-admin.mjs`. It refuses to overwrite an existing administrator and prints no credential values. No sample/default password is supplied.
5. Set your company/GST details, supported countries/state lists and actual Local pricing before opening paid registration. Shipped Local price defaults match the current application fallback: 3 months ₹799, 6 months ₹1,499, 12 months ₹2,799; existing saved platform pricing is not copied because this is a fresh installation.
6. Create online platform asset buckets with `node setup-storage.mjs`, using the same private host environment. It creates only `medicolocal-website-assets` and `medicolocal-store-logos` through the Storage API. Run `medicolocal_storage_policies.sql` afterwards. Public files open by direct URL; browsers get no listing/upload permissions. Old assets are not copied or deleted. Offline pharmacy attachments/logos must use local files, not these online platform buckets.
7. Review the staged service sources under `supabase/functions/medicolocal-*`, the shared `medicolocal` helpers and the existing managed email template dependencies. Resolve the release blockers below **before** deployment/activation.
8. Deploy only the accepted prefixed account/platform services to the managed Cloud function project used by the app. The SQL host and function host are currently separate; running SQL on the shared host does not deploy those services. Preserve the scaffolded managed email/auth hooks and sender configuration.
9. The frontend no longer uses legacy cutover switches to permit another product's tables. Add each remaining service to the accepted list only after its own end-to-end acceptance. Do not set `MEDICOLOCAL_RELEASE_VALIDATED=true` for unaccepted staged services.
10. Ship the native SQLite v3 upgrade with the Windows release only after the desktop release gates pass. Do not paste SQLite statements into PostgreSQL.

## Native upgrade included

- `src-tauri/local-core/src/lib.rs` implements schema v3 and `medicolocal.db`.
- Existing `data/medico.db` is consistently copied through SQLite's backup API before migration; the source remains untouched.
- Internal identity/documents/requests/migrations/module-version/sequence tables are renamed to `medicolocal_`; JSON pharmacy payloads and IDs are not re-authored or stripped.
- New backups use `medicolocal-local-backup-v2` and `medicolocal.db`. Old `medico-local-backup-v1` backups still verify/restore, then upgrade before the local password is restored.
- SQLite settings and collection names remain stable. IndexedDB working-copy keys and the saved desktop folder pointer retain their legacy keys intentionally so existing users' data is still discoverable.
- `native-migrations/003_medicolocal_namespace.sql` records the v2-to-v3 internal layout change for review. **The Rust migration, not manual SQL, handles the file copy, backup, missing-version compatibility and password preservation.**

## Feature preservation map (device collections / payloads)

| Current functionality | Device storage preserved |
|---|---|
| Medicine name/reference suggestions, 21 categories | `catalog_categories`, `catalog_items`; shared lazy reference assets remain app resources, not auto-created stock |
| Manufacturer, rack, packing/loose units, min stock | Catalog JSON fields, including unknown/future fields |
| Batch number, expiry, optional MFG, pack/MRP history | `catalog_items.medicine_batches` and pack metadata |
| Near Expiry 15/30/60/90 and Low/Dead Stock reports | Existing catalog quantities/dates plus saved bill/line history |
| Add Stock, stock-out, supplier return/debit notes | `stock_receipts`, `stock_outs`, `inventory_movements` plus all mirrored collections |
| Daily Stock / Daily Close / Daily Report | `daily_fresh_events`, `daily_fresh_requests` and existing generic mirrored collections |
| POS / Bills / GST / round-off / payment split | `orders`, `order_items`, `bill_records` saved snapshots |
| Customers / cash / dues / histories | `customers`, `customer_dues`, `customer_due_ledger`, `dues_audit_log`, `cash_register`, retained audit collections |
| Drug licence and local module/preferences | Local store/settings payloads retained through the existing adapters; account legal field is available separately |
| Future Expenses/Purchases/Receipts extensibility | Module-version metadata + additive local JSON payload storage; no new module screen or online operational table added |

Retired Starter/Pro/add-on fields already in local files are retained, not deleted or re-enabled. New online pricing includes Local only. New subscription rows reject non-Local plans; a service-only `is_legacy` field exists for a separately authorised future historical migration, not for signup sales.

## Security and managed-resource exceptions

- Every new public table has service-role grants and RLS. No browser can read account passwords, OTPs or administrator credentials from a table.
- Browsers read only active public website content, Local prices and countries. A validated contact enquiry may be inserted without exposing enquiry records.
- Private administration data uses the prefixed server bridge, which rechecks saved Head Admin credentials or a verified host-auth identity; client role flags do not authorize anything.
- All stock/bill/customer online calls must fail closed rather than route to another product.
- Platform-managed `auth`, `storage`, realtime and email-delivery/suppression infrastructure are not renamed or recreated. The Storage API creates product buckets; no custom storage tables/functions are created.
- Managed auth email hooks and email-preview endpoints keep platform-configured names. Shared `_shared` dependencies are directories, not public endpoints. Existing managed secret names may remain because they are platform/provider configuration, not product database objects.
- Old `medico_*` schemas, buckets, services and historical URLs are retained. No writes are made to them by the new installation SQL.

## Release blockers — do not activate yet

1. **External destination acceptance:** the installed platform tables and new Head Admin were reachable and verified on 2026-11-27. New-store/payment flows, country/company/pricing configuration and asset bucket acceptance remain pending.
2. **Fresh signup/payment acceptance:** legacy signup pages still perform some direct store/subscription writes. Those must be replaced by a server-owned, atomic create-store/payment-finalisation path before the new strict platform policies can support paid signup. The staged generic bridge deliberately does not grant anonymous paid-account creation.
3. **Payment contract:** the copied Razorpay create/verify/payment-link sources need a server-owned quote, captured-payment/order/amount/currency/plan/store binding and idempotent activation acceptance. A signature alone must not allow client-provided pricing or duration to activate a plan. No charge has been initiated. These sources remain gated, not a secure payment release.
4. **Legacy account recovery/session sources:** some copied recovery/signup/password-reset code still references old local-host assumptions and fallback defaults. Review/replace these with host-only verified account operations before setting the release flag. Do not deploy a shared default signup password or allow a caller-created session token to prove administrator identity.
5. **Local direct-call audit:** automatic cloud catalog seeding was removed and adapter aliases are tested. Other direct service/storage paths still require activated-desktop no-business-data network acceptance and local asset/reference packaging. The namespace wrapper blocks unmapped online business services at cutover; this does not prove every native workflow is complete.
6. **Desktop release:** native durable-save acknowledgement, complete mixed/dues/returns parity, signed licence issuance, Windows installation/code signing and physical printers remain the pre-existing release gates. The v3 upgrade tests do not complete them.
7. **Realtime/private bridge parity:** review Head Admin realtime subscriptions, nested private joins, old admin-password return assumptions, general-setting writes and support/account sessions against the verified bridge. Current safe bridge can intentionally reject unsupported legacy actions rather than exposing private records.

These are named limitations, not reasons to weaken RLS or route Local records online. The default app is not switched to the incomplete deployment.

## Tests performed

- Fresh PostgreSQL install: passed.
- Repeated PostgreSQL install: passed.
- SQL assertions: 20 platform tables, all RLS enabled, 3 exact Local prices/durations, no online pharmacy tables, denied browser account/admin reads, restricted helper execution, public contact submission and non-Local sale rejection: passed.
- Native Rust suite including legacy file copy, source preservation, full pharmacy field readback, new/old backups, restore/reopen, stock checkout rollback/idempotency: passed (see VALIDATION.md).
- Frontend namespace/Local adapter/stock rules/desktop mirror regressions: 36 passed.
- Connected-host authorised signup/payment/admin toggle save and Windows/printer acceptance: **not performed**. No production record or payment changed.

## Rollback

Before cutover, rollback requires nothing on old stores: they remain untouched. Leave the new namespace installed if you stop the rollout.

For native rollback, retain `medico.db`, the pre-upgrade backups and attachment backups. Never replace a newer working database with the retained old file after new sales; that would lose post-upgrade records. Reconcile/export those records first. Old desktop releases cannot understand the new v3 file.

After an eventual platform cutover, pause administration/signups before rollback. Export/reconcile any new namespace records made after cutover, then disable the new routing configuration. Since this is a fresh install, rolling back routing does **not** automatically copy new accounts into old MEDIco tables.
