## Part 1 — Multi-store aggregation in the Accountancy Test tab

The contract we already shipped (`addon-connect`, `menufy-api`, `store_addon_connections`) supports multi-store natively: **one Accountancy account just holds N API keys, one per MENUfy store**. We do not need new tables. The work is purely on the simulator UI so you can prove the "Dominos sees all 6 stores in one place" flow end-to-end before remixing.

### Changes (one file)

Rewrite `src/components/cafe/AccountancyTest.tsx` to a 3-tab layout. The existing nav entry in `AdminDashboard.tsx` ("Accountancy Test") already points at this component, so no routing changes are needed.

**Top of page (always visible):** "Generate API key for current store" — same as today. Generates an `mfy_live_*` key for the currently-open store. Copy it, paste into My Softwares → Connect, then add it as a Branch below.

**Tab 1 — Branches**
- Form: `Label` (e.g. "Dominos — Bandra") + `API key` + Add button.
- List: every saved branch with a masked key and a Delete button.
- Storage: `localStorage["accountancy_branches"] = [{id, label, apiKey}]` (global, not per-store, so the "Accountancy account" persists across MENUfy store switches).

**Tab 2 — Aggregate** (the proof of the multi-store model)
- Inputs: optional `from_date` / `to_date`.
- Button: "Run for N branches".
- Behavior: for every branch, in parallel, call `GET /verify` and `GET /sales?from_date=&to_date=` with `Authorization: Bearer <key>`.
- Renders:
  - **Combined totals card**: orders, gross, tax, discount, net — summed across all branches that returned 200.
  - **Per-branch breakdown**: one row per branch with store name (from `/verify`), status badge (OK / Error + message), and that branch's orders / gross / tax / discount / net.

**Tab 3 — Single Test**
- The current single-key endpoint tester (verify, sales, orders, expenses, staff, cash-register, inventory, customers), preserved unchanged for debugging.

### Why this is enough

- It exercises the full add-on contract for many stores simultaneously.
- It proves the per-key permission scoping (each branch's key is scoped to one store, so cross-store leaks are impossible).
- The exact same client logic (loop branches, fan out fetches, sum totals) is what the standalone Accountancy app will run after the remix — only the storage moves from `localStorage` to a real `accountancy_connections` table in that project.

### What is intentionally NOT in this step

- No new DB tables in MENUfy. Multi-tenancy of Accountancy lives in the Accountancy project, not here.
- No webhook subscriptions. Pull-on-demand is enough for this validation.
- No charts — raw totals are sufficient to prove the data flow.

---

## Part 2 — Remix procedure (do this after Part 1 passes)

Once the Aggregate tab shows correct combined totals from 2+ MENUfy stores, do this:

1. **Remix this project**: project name (top-left) → Settings → "Remix this project". The remix gets its own Lovable Cloud (its own Supabase). The MENUfy DB stays untouched.
2. In the remix, tell Lovable: *"Strip everything except auth and a blank dashboard. Then build an Accountancy app that connects to an external MENUfy API at `https://lbewsqjhemkaifdfwebu.supabase.co/functions/v1/menufy-api`. Build: a Branches page (label + API key, stored in a new `accountancy_connections` table with RLS owner = auth.uid()), and an Aggregate dashboard that calls `/verify` and `/sales` per branch and shows combined totals + per-branch breakdown."* (I'll give you the exact prompt at handoff.)
3. **Validation loop**: in MENUfy, generate an API key for store A → connect it via My Softwares → in the remixed Accountancy, add it as a branch → run aggregate. Repeat for store B. Combined totals in the remix must match what the in-app Aggregate tab shows in MENUfy.

When that matches, the cross-project contract is proven and we can scale the remix into the real Accountancy product.

---

## Approve to implement Part 1.
