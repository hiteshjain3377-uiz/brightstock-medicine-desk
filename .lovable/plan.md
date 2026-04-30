## Goal
Add an **Accountancy (Test Add-on)** tab inside the Store Dashboard that simulates the add-on side end-to-end, so you can validate the new reversed connect + data-pull flow inside this single project — before remixing into a separate Accountancy project.

## How it works (3-step flow inside the tab)

```text
┌──────────────────────────────┐    ┌──────────────────────────────┐    ┌──────────────────────────────┐
│ Step 1: Generate API Key     │───▶│ Step 2: Connect in           │───▶│ Step 3: Pull data from       │
│ (simulates add-on)           │    │ "My Softwares" → Connect     │    │ MENUfy via Bearer key        │
│ → mfy_live_<store>_<rand>    │    │   paste the key              │    │   /verify, /sales, /orders…  │
└──────────────────────────────┘    └──────────────────────────────┘    └──────────────────────────────┘
```

The tab is **test-only** and uses the real `menufy-api` edge function — the exact same path the future remixed Accountancy project will use. If it works here, it will work there.

## Implementation Steps

### 1. New component: `src/components/cafe/AccountancyTest.tsx`
- **Step 1 card — Generate**:
  - Button generates a fresh `mfy_live_<store-prefix>_<random>` key client-side (same format as `_shared/addon-integration.ts` `generateRawApiKey`).
  - Shows the raw key once with a Copy button.
  - Helper text: "Now go to My Softwares → Connect Accountancy → paste this key."
- **Step 2 card — Save key for testing**:
  - Input + Save button. Persists key to `localStorage` under `accountancy_test_key_<storeId>` so it survives reloads.
  - Note that this is test-only storage; production add-ons will store it in their own DB.
- **Step 3 card — Test endpoints (Tabs)**:
  - Tabs for: Verify, Sales, Orders, Expenses, Staff, Cash Register, Inventory, Customers.
  - Each tab shows the path (e.g. `GET /sales`), a **Run** button, HTTP status badge, latency, and a pretty-printed JSON response panel.
  - Calls go to `${VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/menufy-api<path>` with `Authorization: Bearer <savedKey>`.
- All UI uses existing shadcn primitives (Card, Tabs, Input, Button, Badge) — slim minimal style consistent with the rest of the dashboard.

### 2. Wire the tab into the Store Dashboard
File: `src/pages/AdminDashboard.tsx`
- Add `AppWindow`-like icon (use `Plug` from lucide) and a new nav item:
  ```ts
  { id: "accountancy_test", label: "Accountancy Test", icon: Plug }
  ```
  Inserted right under `softwares` in `allNavItems`.
- Add a `case "accountancy_test"` in `renderContent()` returning `<AccountancyTest storeId={storeData.id} />`.
- Import the component.

### 3. No backend changes needed
- `menufy-api`, `addon-connect`, and the schema already support this exact flow.
- No migration required.

## Test script (what you'll do after this ships)
1. Open Store Dashboard → **Accountancy Test** tab → **Generate New API Key** → Copy.
2. Go to **My Softwares** tab. Make sure HeadAdmin has registered an "Accountancy" software with the **Add-on Base URL** set to this MENUfy project's URL (`https://<project>.supabase.co`). Click **Connect** on it → paste the key → Save.
3. Back in **Accountancy Test** tab → paste the same key in Step 2 → **Save**.
4. Click **Run** on each endpoint tab. Expect HTTP 200 and JSON payloads. `/verify` returns store name + permissions. Permission-gated endpoints return 403 if the permission wasn't granted at connect time — adjust permissions in the Connect dialog and retry.
5. If all green: confidently remix into a standalone Accountancy project; the API contract is proven.

## Files to change
- **NEW**: `src/components/cafe/AccountancyTest.tsx`
- **EDIT**: `src/pages/AdminDashboard.tsx` (add nav item + render case + import)

## What stays the same
- Database schema, RLS, and all existing edge functions.
- `SoftwareManager.tsx` Connect dialog (already implemented in the previous step).
- The remix process — this just gives you a proven contract first.
