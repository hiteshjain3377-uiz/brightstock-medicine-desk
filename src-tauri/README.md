# MENUfy Desktop (Tauri shell) — starter kit

This folder is the **Phase 2 starter kit** for the Local plan. It will NOT
build inside Lovable's sandbox (no Rust toolchain). You must `git pull` the
repo to your own machine and follow the steps below.

## What's here

```
src-tauri/
├── Cargo.toml              # Rust deps (tauri 2, rusqlite, etc.)
├── tauri.conf.json         # window, bundle, updater config
├── build.rs                # tauri build hook
├── src/main.rs             # SQLite plumbing + invoke commands
├── migrations/001_init.sql # initial SQLite schema (mirrors web tables)
└── icons/                  # (you must add) icon.ico, icon.icns, png set
```

Tauri commands exposed to the React app via `@tauri-apps/api/core` `invoke()`:

| Command           | Purpose                                              |
| ----------------- | ---------------------------------------------------- |
| `db_query`        | SELECT, returns JSON rows                            |
| `db_execute`      | INSERT/UPDATE/DELETE, returns affected row count     |
| `db_backup_to`    | Copy the live `shop.db` to a user-chosen path        |
| `db_restore_from` | Replace the live `shop.db` from a chosen `.db` file  |
| `install_id`      | Stable per-machine UUID for license binding          |

The DB file lives at:

| OS      | Path                                                       |
| ------- | ---------------------------------------------------------- |
| Windows | `%APPDATA%\in.bisionn.menufy\shop.db`                      |
| macOS   | `~/Library/Application Support/in.bisionn.menufy/shop.db`  |
| Linux   | `~/.local/share/in.bisionn.menufy/shop.db`                 |

## One-time setup on your machine

```bash
# Prereqs
#   - Node 20+
#   - Rust (stable, via rustup)
#   - Platform deps: see https://tauri.app/start/prerequisites/

# In the repo root
npm install
npm install --save-dev @tauri-apps/cli@^2
npm install @tauri-apps/api@^2

# First run (dev)
npx tauri dev
```

Add these scripts to `package.json` manually (Lovable shouldn't manage them):

```json
{
  "scripts": {
    "build:desktop": "vite build --mode desktop",
    "tauri": "tauri",
    "tauri:dev": "tauri dev",
    "tauri:build": "tauri build"
  }
}
```

## Building installers

```bash
# Windows (.msi + .exe via NSIS) — run on a Windows machine
npx tauri build

# macOS (.dmg + .app) — run on a Mac, then notarize separately
npx tauri build --target universal-apple-darwin
```

Output: `src-tauri/target/release/bundle/...`

## Icons

Tauri needs platform icons in `src-tauri/icons/`. Generate them once:

```bash
npx @tauri-apps/cli icon ./public/icons/menufy-icon-512.png
```

## Code signing (required for distribution)

- **Windows**: EV code-signing cert (~$300/yr) or SmartScreen will block users.
- **macOS**: Apple Developer ID + notarization (~$99/yr).
- Configure via `tauri.conf.json > bundle.windows.certificateThumbprint` and
  `tauri.conf.json > bundle.macOS.signingIdentity`.

## Auto-update

The `plugins.updater.endpoints` URL in `tauri.conf.json` should point to a
JSON manifest hosted on your site or in a public Supabase storage bucket.
Generate a signing keypair with `npx tauri signer generate -w ~/.tauri/menufy.key`
and put the **public** key in `tauri.conf.json > plugins.updater.pubkey`.

## React-side wiring (do this after the first successful `tauri dev`)

1. Add `@tauri-apps/api` to dependencies.
2. Implement `src/data/sqlite/*.ts` adapters that wrap `invoke('db_query', …)`.
3. In `src/data/index.ts`, branch on `__APP_TARGET__`:
   ```ts
   import { repos as supabaseRepos } from "./supabase";
   import { repos as sqliteRepos }   from "./sqlite";
   export const repos = __APP_TARGET__ === "desktop" ? sqliteRepos : supabaseRepos;
   ```

## Edge function backing the license check

`supabase/functions/verify-local-license/index.ts` is already deployed by
Lovable. It expects (and you must add later via a migration):

```sql
ALTER TABLE menufy_store_subscriptions
  ADD COLUMN IF NOT EXISTS install_id TEXT;
```

For the scaffold, license keys are stored in the existing `upi_transaction_id`
column. Replace with a dedicated `license_key` column before you ship.

## What's intentionally NOT included

- Icon files (drop your own brand icons in `src-tauri/icons/`)
- Signing certs / keys
- GitHub Actions release workflow
- Auto-update manifest hosting

Those are environment-specific and live outside the repo.
