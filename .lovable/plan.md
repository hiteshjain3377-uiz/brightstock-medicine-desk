# Phase 2 — MENUfy Desktop (Tauri + SQLite) for the Local Plan

Goal: ship the same MENUfy UI as a real installable Windows/Mac app (`MENUfy-Setup.exe`, `MENUfy.dmg`) that writes to a real `.db` file on the user's disk, while Starter/Pro continue to use Supabase unchanged.

---

## 1. High-level architecture

```text
┌─────────────────────────────────────────────────────┐
│  MENUfy React app (same codebase as web)            │
│  ─────────────────────────────────────────────────  │
│  UI components → data adapter layer                 │
│                    │                                │
│        ┌───────────┴────────────┐                   │
│        ▼                        ▼                   │
│   SupabaseAdapter          LocalSqliteAdapter       │
│   (Starter/Pro,             (Local plan,            │
│    web build)                desktop build only)    │
│        │                        │                   │
│        ▼                        ▼                   │
│   supabase-js            Tauri invoke() → Rust      │
│        │                        │                   │
│        ▼                        ▼                   │
│   Supabase cloud           SQLite file on disk      │
│                            (e.g. C:\MENUfy\shop.db) │
└─────────────────────────────────────────────────────┘
```

Two build targets from one repo:
- `web` build → current behavior (Starter/Pro on Supabase).
- `desktop` build → Tauri shell, ships with `LocalSqliteAdapter` wired in, Supabase calls disabled except license check.

---

## 2. Scope: what runs locally vs stays online

Local on the desktop app, written to the local `.db`:
- POS Billing, Order Management, GST Billing
- Inventory, Promo Codes, Cash Register
- Customer Dues (Khata), Settings
- Reports & Export, Combos, Variants/Modifiers
- Offline Mode (trivially "always offline" for data)

Stays online (calls Supabase / Lovable AI from the desktop app):
- License / subscription check (is this install still paid?)
- Store Assistant (AI) — prompts go to Lovable AI Gateway, data stays local
- Optional: opt-in cloud backup of the `.db` file

Hidden in Local plan (require server/public URL):
- Digital QR Menu, Scan & QR Order
- Multi-Store Management, HeadAdmin analytics for this store
- WhatsApp Bill / E-Invoice add-ons (unless we route through a local print/share flow)

---

## 3. Workstreams & milestones

### M1 — Repo + Tauri shell (week 1)
- Add `src-tauri/` (Rust) to the repo, keep React app untouched.
- Configure `tauri.conf.json`: app id `in.bisionn.menufy`, window 1280×800, icons, updater endpoint.
- Vite config: add `desktop` mode with `base: './'` and `define: { __APP_TARGET__: '"desktop"' }`.
- Verify `npm run tauri dev` boots MENUfy UI inside the desktop window.

### M2 — SQLite layer in Rust (week 1–2)
- Add `rusqlite` + `tauri-plugin-sql` (SQLite feature).
- Define DB location via Tauri `path` API: `%APPDATA%\MENUfy\shop.db` on Windows, `~/Library/Application Support/MENUfy/shop.db` on Mac. Allow user override in Settings → "Database location".
- Write migration runner in Rust that runs versioned `.sql` files at app start (mirrors current Supabase schema for the 15 features, minus auth/multi-tenant columns).
- Expose Tauri commands: `db_query`, `db_execute`, `db_transaction`, `db_backup_to`, `db_restore_from`.

### M3 — Data adapter layer in React (week 2–3)
- New folder `src/data/`:
  - `types.ts` — shared interfaces (`OrdersRepo`, `MenuRepo`, `InventoryRepo`, `KhataRepo`, `CashRegisterRepo`, etc.).
  - `supabase/*.ts` — current Supabase calls refactored behind these interfaces.
  - `sqlite/*.ts` — same interfaces, implemented via `@tauri-apps/api/core` `invoke('db_query', …)`.
  - `index.ts` — picks adapter at build/runtime: `__APP_TARGET__ === 'desktop' ? sqlite : supabase`.
- Refactor existing screens to call `repos.orders.create(...)` instead of `supabase.from('menufy_orders').insert(...)`. Done feature-by-feature so web build stays green.

### M4 — Feature gating + plan model (week 3)
- Extend `PlanTier` to `"starter" | "pro" | "local"` in `src/lib/subscription-plans.ts`.
- Add `LOCAL_PLANS` (local_3 / local_6 / local_12) and pricing.
- Add `LOCAL_HIDDEN_TABS` (QR Menu, Multi-Store, HeadAdmin sync) — hide in sidebar when `tier === 'local'` OR `__APP_TARGET__ === 'desktop'`.
- Subscription page: show Local plan card only when opened from desktop build (or always, with "Download desktop app" CTA on web).

### M5 — Licensing / online check (week 3–4)
- Keep `menufy_store_subscriptions` for Local installs too. Desktop app calls a new edge function `verify-local-license` on launch + once a day:
  - Input: `install_id` (UUID generated at first run, stored in `shop.db`) + `license_key` (entered after purchase).
  - Output: `{ valid, expires_at, plan_key }`.
- Cache last successful check; allow N days grace offline before locking write operations.

### M6 — Backup / restore / export (week 4)
- Settings → Backup tab:
  - "Backup now" → copies `shop.db` to user-chosen folder (Tauri `dialog.save`).
  - "Schedule daily backup" → writes to chosen folder via Rust scheduler (`tokio` interval).
  - "Restore from .db" → replaces current DB after confirmation.
  - Optional: "Upload backup to my Google Drive" via standard OAuth (phase 2.1).
- Keep existing Excel/PDF export untouched — already file-based.

### M7 — Installers, signing, auto-update (week 5)
- Tauri bundler targets:
  - Windows: `.msi` + `.exe` via NSIS, code-signed with EV cert.
  - macOS: `.dmg`, signed + notarized with Apple Developer ID.
- Auto-update: Tauri updater pointed at a JSON manifest hosted on the existing site (or Supabase storage bucket `desktop-releases/`).
- CI: GitHub Actions matrix (windows-latest, macos-latest) builds + signs + uploads artifacts.

### M8 — QA, pilot, rollout (week 6)
- Internal QA on Win10, Win11, macOS 13+.
- Pilot with 3–5 friendly shops on Local plan.
- Add crash/telemetry opt-in (Sentry) — store identifiers only, no business data.

Total realistic timeline: **5–6 weeks of focused work**, plus ongoing maintenance for signing certs and OS updates.

---

## 4. Technical details

**Why Tauri over Electron**
- Bundle size ~5–10 MB vs Electron's ~120 MB.
- Uses OS native webview (WebView2 on Windows, WKWebView on Mac), so the UI matches the browser build closely.
- Rust backend gives us a clean place to own the SQLite file, file dialogs, scheduler, updater.

**Schema parity**
- Take current Supabase tables for the 15 in-scope features and generate a single `001_init.sql` SQLite schema.
- Drop multi-tenant columns (`store_id` becomes implicit — single store per install). Keep `id`, timestamps, and all business fields.
- RLS is irrelevant locally; access control is "you own the machine".

**Adapter contract example**
```ts
export interface OrdersRepo {
  list(filter: OrderFilter): Promise<Order[]>;
  create(input: NewOrder): Promise<Order>;
  update(id: string, patch: Partial<Order>): Promise<void>;
  void(id: string, reason: string): Promise<void>;
}
```
Both `SupabaseOrdersRepo` and `SqliteOrdersRepo` implement this. Screens import via `useRepos()` hook — no `supabase.from(...)` calls remain in feature code.

**AI on desktop**
- Store Assistant calls Lovable AI Gateway from the desktop app using the same fetch path; only the prompt text leaves the machine, never DB rows unless the user pastes them.

**Build commands**
- `npm run build:web` → existing Vite build, deploys to Lovable hosting (Starter/Pro).
- `npm run tauri build` → produces signed installers per OS.

**What stays unchanged**
- Web app, Supabase schema, Starter/Pro flows, HeadAdmin, SuperAdmin, add-ons.
- Only addition on the server side: `verify-local-license` edge function + a `desktop-releases/` storage bucket.

---

## 5. Risks & mitigations

| Risk | Mitigation |
|---|---|
| Schema drift between web (Postgres) and desktop (SQLite) | Single source of truth = TypeScript repo interfaces; CI test that runs the same suite against both adapters |
| Code-signing cost & renewal (EV cert ~$300/yr, Apple $99/yr) | Budget upfront; without signing, Windows SmartScreen scares users |
| Data loss on disk failure | Default-on daily backup to a second folder; loud nag if no backup in 7 days |
| Piracy / license sharing | `install_id` bound license, online check every N days, lock writes after grace period |
| Support burden ("my .db is corrupted") | Ship "Repair DB" tool (SQLite `PRAGMA integrity_check` + auto-restore from latest backup) |
| Multi-device in one shop wants sync | Sell as upsell: "Local + Sync" tier that mirrors local DB to Supabase nightly |

---

## 6. Deliverables at the end of Phase 2

- `MENUfy-Setup-x.y.z.exe` (signed, auto-updating)
- `MENUfy-x.y.z.dmg` (signed + notarized)
- Real `shop.db` on user's disk, backup/restore UI, schedulable
- Local plan visible on Subscription page with 3/6/12-month durations
- `verify-local-license` edge function + license key issuance flow in SuperAdmin
- Docs: install guide, backup guide, license activation guide

Ready to start with M1 (Tauri shell + repo scaffolding) whenever you approve.
