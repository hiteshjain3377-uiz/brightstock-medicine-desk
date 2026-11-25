# MEDIco Local desktop — staged implementation

This native shell is a **maintenance preview, not a production pharmacy installer**.
The existing browser Local plan and Starter/Pro PWA remain operational as before.
Production packaging is intentionally disabled until the complete Local acceptance gates pass.

## Structure

- `local-core/`: independent SQLite storage, migrations, password unlock, backups/import/restore/relocation, signed-lease verifier and preliminary atomic medicine checkout.
- `src/local_commands.rs`: validated native maintenance commands; no arbitrary SQL access.
- `src/main.rs`: shell startup; reads the selected folder pointer without creating an empty database.
- `../src/pages/LocalDesktopMaintenance.tsx`: desktop-only entry, separate from web cloud login and queues.
- `../src/components/store/LocalDataBackupCard.tsx`: Local data controls and browser export.

Data belongs in the selected folder at `data/medico.db`, with `files/`, `backups/`, `exports/` and `logs/` alongside it. Native app configuration stores only the folder/store pointer. Existing `shop.db` or browser databases are not automatically moved or overwritten.

## Maintenance commands

`local_pick_folder`, `local_open`, `local_status`, `local_unlock`, `local_lock`,
`local_list`, `local_import`, `local_backup`, `local_restore`, `local_move`.

New database activation and pharmacy operational writes are not registered yet.
The old raw `db_query`, `db_execute` and live-file-copy commands have been removed.
The old generic migration/SQLite repository stubs are **not** used by the new entry.

## Test the independent core

```bash
cargo test --manifest-path src-tauri/local-core/Cargo.toml
bunx vitest run src/lib/local-desktop.test.ts
```

The core tests use real disposable SQLite files and run without a desktop GUI.
A native webview/Windows installer additionally requires Tauri platform dependencies,
WebView2/Windows build tools where applicable, and signed release infrastructure.
No native installer, activation or physical-printer flow has been verified here.

## Release status

See `../docs/local-desktop-status.md` and the Local section of `../roadmap.md`.
Remaining gates include complete pharmacy accounting/returns/stock adapters, online
signed-lease issuance and local activation, encryption/scheduled second-location
backups, secure native capabilities, full offline/restart/printing acceptance and
zero-business-data network audit. Only then enable packaging and Local onboarding.
