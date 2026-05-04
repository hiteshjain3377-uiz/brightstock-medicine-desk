## Diagnosis (verified against the live database)

I queried Punjabi Ghar directly. Here is the **truth** for store `aefe2ddd…677` right now:

| Preset | Real total | What MENUfy Analytics shows | What Accountancy shows |
|---|---|---|---|
| Today | ₹590 / 2 orders | ₹590 ✅ | ₹590 ✅ |
| Last 7 Days | **₹5,024 / 16 orders** | ₹5,897 ❌ | ₹5,024 / 16 ✅ |
| This Month | ₹1,175 / 3 orders | ₹1,175 ✅ | ₹1,175 / 3 ✅ |
| This Year | **₹8,232 / 27 orders** | ₹8,232 ✅ | ₹5,897 / 17 ❌ |

So there are **two different bugs**, in two different projects:

### Bug A — in MENUfy (this project)
The "This Week" KPI card on the Analytics page uses an **8-day window** (`today - 7 days`) instead of last-7-days (`today - 6 days`). That's why it returns ₹5,897 when the API returns ₹5,024. File: `src/components/cafe/CafeAnalytics.tsx` line 200.

### Bug B — in the Accountancy/remixed project (NOT this project)
- "This Week" already shows the correct ₹5,024, so it IS calling `/sales?preset=last_7_days`.
- "This Year" shows **the same ₹5,897 / 17 orders** as MENUfy's wrong "This Week". That number doesn't appear anywhere in the year data. This means the Accountancy app is **never calling `/sales?preset=this_year`** — it's loading "This Week" once on page mount and then reusing that response for the "This Year" card too (or it's filtering a cached `last_7_days` array client-side and labeling it Year).

The MENUfy `/sales` endpoint itself is correct. I confirmed `last_7_days`, `this_month`, `this_year` all return the right totals. So the Accountancy app just needs to actually call them — one fetch per card, not one fetch reused for all cards.

---

## What I'll change in MENUfy (this project)

**File:** `src/components/cafe/CafeAnalytics.tsx`

Change line 200 from:
```ts
const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7).toISOString();
```
to a true rolling 7-day window (today − 6, start of local day):
```ts
const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0).toISOString();
```

This will make MENUfy's "This Week" card show ₹5,024 / 16 orders, matching `/sales?preset=last_7_days`.

That's the only change needed on this side. The API is already correct.

---

## Prompt to give the Accountancy/remixed project

Copy/paste this:

```text
Fix the KPI cards on the Pulled Data screen. The values are wrong because each card is not calling the MENUfy /sales endpoint independently.

Symptom for the connected store "Punjabi Ghar":
- This Week card shows ₹5,024 / 16 orders → CORRECT
- This Month card shows ₹1,175 / 3 orders → CORRECT
- This Year card shows ₹5,897 / 17 orders → WRONG (this is the old "This Week" number from MENUfy's buggy dashboard, not a year total)
- Correct values from MENUfy /sales API:
    Today        → ₹590 / 2
    Last 7 Days  → ₹5,024 / 16
    This Month   → ₹1,175 / 3
    This Year    → ₹8,232 / 27

Required behavior:

1. On the Pulled Data screen, for the four top KPI cards (Today's Revenue, This Week, This Month, This Year), make FOUR independent fetches in parallel against the connected branch's MENUfy API:

   GET {menufy_api_base}/sales?preset=today&basis=dashboard&timezone=Asia/Kolkata
   GET {menufy_api_base}/sales?preset=last_7_days&basis=dashboard&timezone=Asia/Kolkata
   GET {menufy_api_base}/sales?preset=this_month&basis=dashboard&timezone=Asia/Kolkata
   GET {menufy_api_base}/sales?preset=this_year&basis=dashboard&timezone=Asia/Kolkata

   Header: Authorization: Bearer <stored mfy_live_ key for that branch>

2. For each card, read the value from response.totals:
   - Revenue = response.totals.gross_revenue
   - Orders  = response.totals.total_orders

   Do NOT compute these from response.data[] (the daily array is for charts only).
   Do NOT reuse the same fetch result across multiple cards.
   Do NOT slice/filter the last_7_days dataset to derive month or year totals.

3. When the user changes the From/To date pickers or clicks the Today/Yesterday/7d/Month/Year preset buttons in the lower filter bar, that filter MUST only update the table/chart below — it must NOT mutate the four top KPI cards. The four KPI cards always reflect their own fixed presets and re-fetch only on branch change or manual refresh.

4. If the connection is multi-branch, run the four fetches per branch and sum totals.gross_revenue / totals.total_orders across branches for each card. Never sum a "last_7_days" total into a "this_year" card.

5. Add a dev-only console.log per card showing: preset, gross_revenue, total_orders, range.from_date, range.to_date. This makes drift instantly visible.

6. After implementing, validate with Punjabi Ghar branch — the four cards must read 590 / 5024 / 1175 / 8232. If This Year still shows 5897, the year fetch is not actually being made (check the network tab for a /sales?preset=this_year request).
```

---

## Implementation order on this project

1. Fix `CafeAnalytics.tsx` weekStart to last-7-days (today − 6).
2. Verify in preview that MENUfy's "This Week" card now shows ₹5,024.
3. You then paste the prompt above into the Accountancy project.

Approve and I'll apply the MENUfy fix.
