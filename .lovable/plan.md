## Goal

Add a **View Live Demo** button next to **Get Started** on the homepage hero. Clicking it opens `/demo/dashboard` — a full replica of the admin dashboard, pre-seeded with realistic default data. Everything works (POS, orders, menu, inventory, customers, analytics, settings UI) but nothing touches the backend. Closing or reloading the tab wipes all changes back to the seed.

## What I'll build

### 1. Hero CTA — "View Live Demo"
- Add a secondary outline pill button beside the existing "Get Started" button in `src/components/ui/hero-195.tsx`.
- Links to `/demo/dashboard`.

### 2. New route `/demo/dashboard`
- Register in `src/App.tsx` (lazy-loaded like other routes).
- Renders the same `AdminDashboard` page, wrapped in a `DemoModeProvider` that:
  - Skips all auth / store-load logic (no `/admin/login` redirect).
  - Injects a fake active store, fake user, fake subscription (Pro tier so every tab is unlocked), fake branches, fake counters.
  - Shows a persistent slim top banner: **"Demo Mode — changes are not saved. Refresh to reset."** with a "Back to site" link.

### 3. Cloud isolation (the critical part)
A new module `src/lib/demo-mode.ts` exposes `isDemoMode()` (true when the URL starts with `/demo/`).

`src/lib/supabase.ts` already proxies the Supabase client. I'll extend that proxy so that **when `isDemoMode()` is true**:
- `supabase.from(table)` returns an in-memory mock query builder backed by a seeded JS store (`src/lib/demo-store.ts`). It supports the chain methods the dashboard actually uses (`select`, `insert`, `update`, `delete`, `eq`, `in`, `order`, `limit`, `single`, `maybeSingle`, `range`, etc.) and resolves with `{ data, error: null }`.
- `supabase.rpc(...)` returns no-op success responses (stamps/wallet RPCs simulate the same shape).
- `supabase.auth.*` returns a fake session/user; `onAuthStateChange` fires once and is inert.
- `supabase.functions.invoke(...)` returns canned success responses (no email send, no payment, no OTP).
- `supabase.channel(...)` returns a stub that ignores subscribes (no realtime).
- `supabase.storage.*` returns no-op responses (uploads return a fake public URL pointing at a placeholder).

Result: every existing dashboard component keeps working unmodified — every call is intercepted before it leaves the browser.

### 4. Seed data (`src/lib/demo-store.ts`)
A typed in-memory dataset, generated fresh on every page load (no localStorage, no sessionStorage):
- 1 store ("Demo Café"), 1 branch, 2 counters
- ~12 menu items across 4 categories with images (use existing placeholders)
- ~8 inventory items
- ~6 customers (a few with stamps + wallet balance)
- ~15 historical orders spread over the last 30 days (for analytics charts)
- Default tax, currency (INR), business hours, GSTIN
- Default subscription = Pro plan, expiry 1 year out, all add-ons enabled
Mutations (insert/update/delete) mutate the in-memory arrays so the UI updates instantly and queries re-read the latest state. Closing/refreshing the tab re-imports the seed module → fresh state.

### 5. Safety guards
- The supabase proxy intercept only activates when `window.location.pathname.startsWith('/demo/')`. Real admin sessions are untouched.
- `setCurrentLocalStoreId` is not called in demo mode — local-IndexedDB routing stays off.
- The demo banner exposes a "Reset demo" button that re-seeds and reloads the route.

## Technical notes (skim if non-technical)

- No new tables, no migrations, no edge functions, no Supabase changes whatsoever.
- All work is frontend-only: hero button, one new route wrapper, one demo provider, one in-memory store, plus extending the existing Supabase proxy in `src/lib/supabase.ts` with a `demo` branch that takes priority over the existing `local` branch.
- Realtime, OTP, payments, emails, file uploads — all stubbed to no-ops returning success shapes the UI expects.
- Bundle impact is small: the seed file is ~10 KB of JSON-like data, lazy-loaded only on `/demo/*`.

## Files to add / change

- `src/components/ui/hero-195.tsx` — add "View Live Demo" button.
- `src/App.tsx` — register `/demo/dashboard` route (lazy).
- `src/pages/DemoDashboard.tsx` — new wrapper that mounts `AdminDashboard` inside `DemoModeProvider` + demo banner.
- `src/lib/demo-mode.ts` — `isDemoMode()` helper + `DemoModeProvider` context.
- `src/lib/demo-store.ts` — seed data + in-memory query/RPC/storage/auth/functions/realtime mock layer.
- `src/lib/supabase.ts` — proxy gains a demo-mode branch that short-circuits to the mock layer.

## Out of scope (explicit non-goals)

- No persistence at all (no localStorage, sessionStorage, IndexedDB).
- No demo for HeadAdmin dashboard, employee cash-counter, public menu, or shared screens — only the admin dashboard the customer would evaluate.
- No payment, no OTP, no email send paths even simulated end-to-end — they just return success.
