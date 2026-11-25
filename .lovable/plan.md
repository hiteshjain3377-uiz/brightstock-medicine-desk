# MEDIco Local Plan — Desktop Pharmacy Database

## 1. Outcome and boundaries

Replace the **Local plan’s browser-held business storage** with a Windows desktop application using **SQLite `medico.db`** in a folder chosen by the pharmacy. Reuse MEDIco’s familiar screens and pharmacy calculations.

- **Starter and Pro stay unchanged:** prices, features, billing, PWA installation/updates, cloud services and offline synchronization.
- **Local business data stays local:** bills, lines, inventory, batches, customers, dues, cash, reports, settings and files. No cloud stock mirror, business-data upload queue, automatic cloud backup or remote sales analytics.
- Internet is used only where required for account/admin verification, licence activation, subscriptions/renewals and signed application updates. Requests carry necessary account/store/device/licence information—not pharmacy records.
- Expenses, Purchases and Receipts are **future Local-only modules**. Prepare safe database expansion; do not build these tabs now.

## 2. Current system and recommendation

Local uses browser IndexedDB. The Tauri/SQLite starter kit has incomplete repositories/schema, non-atomic bill/stock writes and unsafe open-file backups. Local cloud dependencies also need replacement.

**Recommend Tauri 2 + SQLite**, reusing React screens/calculations and completing the native layer. Electron is viable; Tauri builds on the existing foundation. Validate Windows builds/printing.

Bundle UI/fonts/icons/receipts/medicine data, not the published website. Native code owns SQLite/files; the hosted app gains no persistent server.

**Confirmed scope:** one pharmacy computer first. Design for future LAN counters; never share the live SQLite file over a network.

## 3. Setup and everyday use

First run: install → online admin sign-in/Local activation → choose writable folder → create/import database → local unlock/printer setup. Suggest a non-system drive if available; C: is allowed. Offline restarts use local unlock and a valid verified licence.

```text
D:\MEDIco\
  data\medico.db
  backups\
  files\logos\
  files\attachments\
  files\exports\
  logs\
```

SQLite’s live WAL/SHM files must not be deleted or omitted from a live-file copy. App settings store the path/device identity; each database is pharmacy-bound.

Add Local-only **Data & Backup**: location/free space/version/last backup, Back Up Now, Restore and Change Location. Reject network shares/known synced live folders where detectable; warn about sync folders. Backup copies may go to a second local/external drive.

## 4. Fully local workflows

Complete local adapters for all currently entitled features:

- POS/barcodes, loose/strip/pack quantities, batch prices, Bills, receipts/reprinting and PDF/Excel exports.
- Medicine entry/import/edit, default/custom categories, manufacturer/rack, packing, batch dates, minimums and availability.
- Add Stock, receipts/movements, stock-outs, supplier returns/debit notes and audit history.
- Near Expiry, Low Stock, Dead/Slow-Moving Stock, analytics and locally enabled Daily Stock/Close/Report.
- Customers/dues, cash register, permitted promotions, returns and financial reversals.
- Settings, drug licence, GST defaults/overrides, rounding, logos and printers.
- Bundled medicine information/substitutes; reference data never creates stock.

Preserve entitlements; do not activate excluded add-ons. Authorise included local adjustments natively.

Off-site public bill/wallet/membership/stamp links cannot read local records. Keep Local exclusions and printable bills/PDFs. No cloud-linked sharing or AI exposing pharmacy data. Subscription payments/recovery need internet; cash/UPI/card recording is local, not proof of online payment.

## 5. Atomic billing, stock and printing

One SQLite transaction validates permissions/stock, allocates batches, saves bill/lines and tax/discount/rounding/batch-price snapshots, deducts exact base units, writes movements/financial ledgers and assigns the bill number.

- Revalidate expiry/quarantine and availability; preserve FEFO/explicit-batch rules and shared loose/pack stock.
- Request IDs/constraints prevent duplicate sales; failures roll back all writes. Print only after commit; failed printing permits reprint without another sale.
- Returns, edits, deletion and Daily Close are authorised, atomic and auditable, reconciling original batches and amounts without duplicate deductions.
- Preserve historical calculations and explicit money precision, not floating-point ledger accumulation.
- Support offline Windows A4/58mm/80mm printing with preview/dialog fallback. Test physical printers; browser Bluetooth/RawBT compatibility cannot be assumed.

## 6. Account checks, licensing and permissions

Cloud is an account/licence authority, not a business-data replica.

- Online activation/recovery verifies paid Local entitlement, including legacy plan markers—not browser flags.
- Server issues a signed store/device-bound lease, verified natively offline. No private/service/signing keys in the installer.
- Recheck on online launch/reconnection and at most daily, without interrupting a bill.
- Proposed **7-day offline verification allowance**, retaining the existing verifier policy and capped by paid expiry; not seven extra days after subscription ends.
- Daily local unlock uses salted password hashes/OS-protected credentials, never plaintext cloud passwords. Native permissions protect sensitive writes, exports and restore.
- Revocations refresh on the next online check within the lease. Known expiry/revocation stops new chargeable operations, not authorised read/reprint/export/backup or data retention.
- Clock rollback requires verification; offline licensing cannot be absolutely tamper-proof against the machine owner.

## 7. Future-ready `.db` upgrades

Numbered **SQLite migrations** track identity/version/upgrades/app compatibility. Updates upgrade existing databases, never replace them with empty ones.

- Future Local tabs add tables/fields, repository operations and Local-only feature registration.
- Expenses can link to local cash; Purchases to stock receipts/movements; Receipts to bills/purchases and attachments. Do not create competing stock/financial ledgers.
- Prefer additive changes; preserve IDs, historical bills and populated fields. Turning a module off hides it without deleting history.
- Back up before upgrading, apply migrations transactionally and validate. Failed upgrades leave recoverable old data; older apps refuse incompatible newer schemas.
- Initially preserve existing batch representation at the adapter boundary. Any later restructuring needs an explicit reconciled migration, never silent conversion.

## 8. Backup, restore and moving folders

- WAL, foreign keys, full durability, busy timeout, serialised writes and single-instance database ownership.
- Use SQLite online backups, never copy an open database file.
- Proposed defaults: daily, graceful-close and pre-upgrade backups; retain 30 successful scheduled backups, manual backups separately.
- Backup database/attachments with manifest/checksums; exclude live credentials/private keys. Offer password-protected portable archives; recommend drive encryption.
- Restore validates pharmacy identity, safe archive paths, checksums/schema/integrity; close connections and back up current state first. Warn that post-backup changes are lost.
- Relocation pauses writes, verifies a consistent copy, switches paths atomically and retains the source until confirmed.
- Missing drive/disk-full/backup failures show warnings; never claim failed commits succeeded or silently create an empty replacement database.

## 9. Existing customer data migration

Export existing browser/device or legacy desktop data with settings/files and source backup. Import to temporary SQLite preserving IDs, bills/dates, batches/stock, balances/history and unknown populated fields. Reconcile counts/totals/dues/files; report discrepancies. Activate only after validation/admin confirmation; retain source and repeatable imports.

Stage cutover: legacy browser remains available for export, not parallel writable billing after migration. No automatic cloud inventory download/local upload; later plan changes do not automatically transfer business records.

## 10. Technical isolation

Separate native desktop code/build from the web/PWA. Verified Local entitlement + native runtime + pharmacy identity selects SQLite; missing setup never falls back to cloud. Audit host queries, functions/RPC, storage, realtime, browser settings and cloud queues. Allowlist account/licence traffic only; Local commands never enter cloud replay queues.

Native commands are validated, parameterised and permission-scoped. Restrict capabilities/file paths/external navigation, escape receipts and redact logs.

Future LAN counters use a primary PC owning SQLite and authenticated registered counters with atomic stock/numbering. No shared-file database or independent sales if the primary PC is unreachable. Not included now; no cloud sync.

## 11. Delivery and acceptance

1. Isolation audit, complete schema/native layer, licensing/setup/folders.
2. Inventory/stock, POS/Bills/printing, customers/dues/cash/reports.
3. Remaining entitled Local workflows/settings/reference assets/permissions.
4. Import, backups/restore, relocation and upgrade system.
5. Windows installer, signed updates, instructions and pharmacy pilot.

Windows builds/printing require Windows validation. Supply signing credentials securely; unsigned installers may show publisher warnings.

Before cutover, verify offline restart/unlock → medicine/batches → loose/strip sale → print → Bills/stock/balance readback; GST/rounding, expiry/stock limits, returns/edit/deletion/Daily Close; crash/retry/disk/drive/printer failures; backup/restore/import/move and sample future-schema upgrades. Inspect network traffic for zero Local business uploads. Regression-check unchanged Starter/Pro PWA/cloud billing/queues/entitlements/add-ons; test LAN if selected.

**Approval covers the plan only. No app behaviour, customer database or installer has changed yet.**
