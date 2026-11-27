# MEDIco Local: medicolocal namespace and complete installation package

## Outcome
Provide a reviewed installation and migration package for this software in your existing shared database, with **medicolocal** names for all product-owned resources. Keep MENUfy, SALEzy, CRM and the existing MEDIco resources untouched.

Only the **Local offline plan** will be offered. Pharmacy business records will remain on the client's computer; the shared online database will support accounts, administration, subscriptions/licences and the public website.

**This is the plan for approval. No database changes, service renames or application cutover will happen before approval.**

## Important findings from the current code
- The app still references `medico_` tables, `medico-` buckets and both prefixed and unprefixed Edge Functions. SQL alone will not switch those references.
- The previous `medico_full_install.sql` includes retired add-ons and operational cloud tables, and does not reliably represent all later staged pharmacy updates. It is not suitable for a simple search-and-replace release.
- The native Local database currently uses `data/medico.db` and internal `medico_*` storage tables; it needs its own SQLite upgrade, not PostgreSQL SQL pasted into the shared database.
- Some Local routing paths still have cloud fallbacks/catalog reads. Namespace migration must not copy those patterns into the new Local-only installation.
- Native save durability, signed licence issuance and Windows/printer acceptance still have unfinished work. This package will identify those release gates; a SQL installation cannot complete them by itself.

## 1. Build a complete resource and feature inventory
Map every current app-owned table, RPC, trigger, policy, index, bucket, Edge Function, scheduled task, URL and caller. Classify each as:
1. Online account/licence/administration or public website.
2. Device-only pharmacy data.
3. Retired functionality retained solely for historical compatibility.
4. Platform-managed infrastructure that must not be renamed.

Reconcile the existing installer with the dated update sources and current application payloads, rather than assuming the old installer is complete.

### Naming convention
| Resource | New convention | Example |
|---|---|---|
| PostgreSQL application tables | `medicolocal_...` | `medicolocal_stores` |
| PostgreSQL RPCs, triggers, policies, indexes | `medicolocal_...` | `medicolocal_generate_store_access_code` |
| Product-owned Edge Functions | `medicolocal-...` | `medicolocal-create-head-admin-store` |
| Online public/platform asset buckets, only where needed | `medicolocal-...` | `medicolocal-website-assets` |
| Native SQLite internal tables | `medicolocal_...` | `medicolocal_documents` |
| New native database file | `medicolocal.db` | Pharmacy-selected local folder |

The visible brand remains **MEDIco**. Managed `auth`, `storage`, email-delivery infrastructure and other system resources retain their required platform names. Any managed hook/preview endpoint that cannot safely be renamed will be listed explicitly as an exception, not silently broken.

## 2. Deliver complete shared-host PostgreSQL administration SQL
Generate `medicolocal_platform_install.sql` from the verified current feature inventory, including:
- Head Admin settings and verified administrative access.
- Store/account registration records, signup controls and countries/state configuration.
- Local-only pricing, subscription/payment records and account/licence metadata.
- Registration promotions and payment-finalization dependencies still used by Local signup.
- Public homepage banners, testimonials, Trusted By logos and saved visibility switches.
- Contact enquiries/comments and platform support records where used, excluding pharmacy-data attachments.
- Required helper functions, indexes, constraints, validation triggers, explicit grants and scoped access policies.

Seed only required defaults; never seed fake stores, bills, medicine stock or payment records. Do not invent Local prices: use the verified current settings or explicitly report missing values.

**Do not provision new online pharmacy bills, stock, batches, customers, ledgers, receipt files or backups.** Those belong to SQLite for Local. Do not recreate managed email queues/suppression tables or the removed add-on sales infrastructure.

## 3. Include all current pharmacy updates in the device-local upgrade
Deliver a separate, versioned native migration and compatibility update covering preservation of:
- Medicine categories and the shared reference/suggestion data without creating inventory automatically.
- Manufacturer, rack, drug licence, medicine units and packing.
- Required batch/expiry and optional manufacturing dates, pack quantities, loose-unit stock and batch-price metadata.
- Minimum-stock rules, 15/30/60/90-day near-expiry views and dead/slow-moving stock inputs.
- Stock receiving, stock-out reasons/history, movements and Daily Stock/Daily Close/Daily Report data.
- Bill lines, GST snapshots, inclusive/exclusive settings, final rounding, payment allocations, cash/dues records and retained audit history.
- Existing customer records, reports, exports and local settings needed by currently enabled screens.

Keep historical fields and existing disabled-module records readable; do not re-enable Starter/Pro, WhatsApp Bill Sharing, Membership, Loyalty Card or Virtual Wallet. Future Expenses/Purchases/Receipts upgrades retain existing module-version support without adding new module screens in this request.

Back up existing native files before migration, preserve identifiers and unknown populated fields, verify record counts and totals, and keep the source file until the new file is validated. Update file discovery, restore and manifest compatibility together. Do not rename IndexedDB stores or authentication storage keys blindly and strand existing sessions/data.

## 4. Supply prefixed services, storage setup and application integration
SQL cannot deploy Edge Functions, configure secrets or migrate actual stored files. Include these separately in the package:
- Prefixed source for the active account, registration, Local subscription/Razorpay, licence-check and Head Admin/public-site services.
- Updated frontend calls, shared-host clients, Local/demo adapters, RPC names, nested relationships and permitted-table lists.
- A storage setup script using the Storage API, plus SQL policies for allowed assets. Do not create cloud bill, customer, biometric or pharmacy-backup buckets for Local.
- Copy only verified website/platform assets when needed; retain old URLs until replacement assets are checked. Pharmacy logos/attachments used offline remain local as appropriate.
- Deployment instructions separating the shared database host from the managed Cloud function/email host. Do not assume all services currently run on the shared host.
- Existing secrets remain server-side and are not embedded in the download. Managed auth/email hooks are reconfigured only through supported platform settings.

The allowed online scope is account/admin/licence/subscription and public platform administration, not pharmacy-data synchronization. Direct Local business-data calls fail closed rather than falling through to online tables.

## 5. Preserve existing records safely
Default to an **additive migration**, not destructive renaming:
- Create the new namespace alongside the old one.
- Supply a separate, opt-in existing-record copy script, scoped only to this application's verified stores and platform records.
- Check IDs, references, subscriptions and payment totals before switching callers. Freeze affected administration writes during the final copy to prevent missed changes.
- If existing cloud pharmacy records need transfer, export/import them to the selected computer separately; never move them into new online operational tables.
- Preserve old Starter/Pro/add-on payment history as read-only legacy history where applicable; never seed those offers into new pricing.
- Leave all old `medico_*` resources in place. No deletion of old objects, historical files or another product's records is included.
- Provide a rollback procedure using retained sources and backups. Flag any post-cutover writes that must be reconciled before rolling back.

The actual external host schema and existing record ownership must be verified before running a data-copy script. Screenshots show shared products but do not establish which records are safe to migrate.

## 6. Validate before handoff
Use disposable PostgreSQL and SQLite databases for:
- Fresh installation and repeat installation.
- Dependency ordering, one grant block per new public table, scoped policies and restricted RPC execution.
- Strict namespace checks: no changes to MENUfy, SALEzy, CRM, old MEDIco or managed resources.
- Existing-record migration, identifiers, counts, monetary totals and source preservation.
- SQLite reopen/restore after upgrade and current pharmacy field preservation.
- Local-only plan checkout rules and retained legacy payment history.
- Frontend/service reference consistency and Local/demo isolation tests.

Where authorized sessions are available, verify signup → payment → persisted Local subscription and Head Admin → saved homepage toggle → public readback. Payment capture requires your action; do not initiate a charge for testing without approval.

Report external-host, native durable-save, installer, signed licensing and physical-printer checks separately. Do not describe an untested Local desktop release as complete.

## Downloadable handoff after approval
Provide a ZIP containing:
1. `medicolocal_platform_install.sql` — complete online administration/public-site schema.
2. `medicolocal_existing_platform_data_copy.sql` — optional, verified and scoped migration of existing records; withheld if scope cannot be established.
3. Versioned SQLite upgrade source and native compatibility changes.
4. Active prefixed Edge Function source and shared dependencies.
5. Storage API setup script and scoped storage-policy SQL.
6. Resource mapping, preserved legacy/managed exceptions and validation results.
7. `README.md` with exact install order, deployment, configuration, backup and rollback steps.

Update the app's relevant references as part of the approved implementation, while leaving the live shared-host cutover for the verified deployment step. No single SQL file will be presented as sufficient to deploy services or finish the Windows desktop app.

## Scope limits
This request covers naming, complete schema/deployment delivery and compatibility updates for existing functionality. It does not authorize deleting old records, modifying other products, reintroducing removed plans/add-ons, enabling new modules or uploading Local pharmacy data.
