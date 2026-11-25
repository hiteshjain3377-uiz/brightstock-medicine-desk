# MEDIco Local desktop implementation status

## What is implemented and testable

- Independent Rust/SQLite core under `src-tauri/local-core`, using a real user-folder `data/medico.db`, WAL, FULL durability, foreign keys and serialised transactional writes.
- Pharmacy-bound identity, Argon2 local unlock, validated collection commands and retry fingerprints. No network dependencies in this core.
- Versioned additive schema upgrades and preserved pharmacy payloads, including batch JSON and unknown future fields.
- Browser collection import to an empty database, transaction rollback on duplicate/invalid rows, preserving source data.
- SQLite-consistent backups, attached-file checksums, backup verification, 30 scheduled-backup retention, manual backups, restore preserving local unlock, and verified destination copies for relocation.
- Ed25519 signed-lease verification with seven-day maximum offline allowance bounded by paid expiry and clock rollback checks. **Lease issuance is not connected yet.**
- Initial atomic batch bill/lines/stock/movements/numbering core with quantity/MRP/expiry/quarantine checks, rollback and retry protection. **Not registered as a production command; dues/wallet and complete financial validation remain deliberately unavailable.**
- Native maintenance commands for open/unlock/lock/list/backup/restore/move/import. Generic arbitrary SQL commands have been removed from the new shell.
- Dedicated desktop maintenance entry that does not mount cloud login, operational screens or cloud offline queues. Web execution keeps its existing app and PWA flow.
- Local-only General settings browser export button for transition. Browser Local remains its original operational adapter; no automatic migration or cutover.

## Not a production desktop release

Desktop packaging is disabled in the native configuration. No installer is supplied or published. The maintenance shell cannot create a new production pharmacy database or perform POS sales. Existing browser Local records are not changed. The former `shop.db` and old identity paths are not automatically imported or overwritten.

The core tests create disposable, real SQLite files directly. That does not verify Windows installation, the webview command bridge, physical printers or a pharmacy admin's production sign-in. The new SQL/SQLite code does not change the connected operational PostgreSQL database.

## Remaining delivery dependencies

1. Complete signed lease issuance/online account verification and native production activation, device identity persistence, lease rechecks and local credential recovery. Keep secrets server-side.
2. Connect full pharmacy repositories and all direct browser/host bypasses to native commands; retain browser source export until cutover. Existing repository stubs must not be used by the new maintenance entry.
3. Complete trusted tax/discount/rounding/dues/cash ledger validation, mixed and legacy medicine paths, FEFO auto-allocation, batch returns/edit/deletion and stock receiving/Daily Close parity, then register writes.
4. Complete native local files/assets/reference packaging, backup encryption, second destination, automated daily/close scheduling, and import financial reconciliation/attachment previews.
5. Finish secure native capability/CSP policy, update delivery, release pipeline and Windows/physical-printer tests. Native GUI prerequisites (GTK/WebKit on Linux or Windows WebView2/build tooling) are not available in the current sandbox. The independent core compiles/tests here.
6. Run the full activated desktop offline/restart/printing flow and network audit; verify Starter/Pro cloud/PWA regressions. Only then enable production packaging and switch Local onboarding.

## Tests

```bash
cargo test --manifest-path src-tauri/local-core/Cargo.toml
bunx vitest run src/lib/local-desktop.test.ts src/lib/medicine-batches.test.ts src/lib/daily-fresh-stock-rules.test.ts src/lib/order-staff-session.test.ts
```

Future Local module changes add numbered native schema migrations and collection/repository registration. They must link to current movements/bills/ledgers rather than introducing competing stock or money writers. The current schema has module-version metadata; future Expenses/Purchases/Receipts views are not built in this request.