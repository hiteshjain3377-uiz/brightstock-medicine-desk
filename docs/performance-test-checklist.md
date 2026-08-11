# Performance & Reliability Test Checklist

Use this checklist after every change that touches public-facing routes
(`/catalog/:slug`, `/bill/...`, `/loyalty-card/...`) or the order placement flow
in `src/pages/DigitalCatalog.tsx`.

Goal: confirm QR / public links open quickly and that the **first** order
attempt succeeds under realistic field conditions (cold cache, weak mobile
network, low-end device).

---

## 1. Test environments

Run each scenario against:

| Env | URL pattern | Notes |
|-----|-------------|-------|
| Preview | `https://id-preview--<id>.lovable.app/catalog/<slug>` | Latest unpublished build |
| Published | `https://<custom-domain>/catalog/<slug>` | What customers actually scan |

Test on:
- Desktop Chrome (baseline)
- Real Android mid-range phone (or Chrome DevTools → "Mobile, Slow 4G", 4× CPU throttle)

Always start from a **cold cache**: DevTools → Network → "Disable cache" + hard reload (Ctrl/Cmd+Shift+R), or use an Incognito window.

---

## 2. QR / public link load-time checklist

For `/catalog/<slug>`, `/bill/<slug>/<order>`, `/loyalty-card/<id>`:

- [ ] **Time to First Byte (TTFB)** < 800 ms on Slow 4G
- [ ] **First Contentful Paint (FCP)** < 2.5 s on Slow 4G
- [ ] **Largest Contentful Paint (LCP)** < 4.0 s on Slow 4G
- [ ] **Time to Interactive (TTI)** < 5.0 s on Slow 4G
- [ ] **Initial JS transferred** for the route ≤ 350 KB gzipped
  - Verify lazy chunks: opening `/catalog/...` should NOT download
    `AdminDashboard`, `HeadAdminDashboard`, `SubscriptionCheckout`, etc.
  - Check DevTools → Network → JS, sort by size; confirm only the route's
    own chunk + shared vendor chunks are fetched.
- [ ] No render-blocking request > 1.5 s
- [ ] No `console.error` in the first 5 s
- [ ] Page is visually usable (catalog items / bill / stamp card visible) before
  any user input is required

How to measure quickly:
1. DevTools → Lighthouse → "Mobile" + "Performance" → Analyze.
2. Record the four Web Vitals above; paste into the PR notes.
3. DevTools → Performance → Record a cold reload; confirm the main thread is
   idle within 5 s.

---

## 3. First-attempt order success checklist

Target: a customer's **first tap** on "Place Order" must create the order.
No "Failed to place order" toast on attempt #1 in any of the scenarios below.

### 3.1 Happy path (fast network)
- [ ] Open `/catalog/<slug>?table=<n>` cold
- [ ] Add 1 item → open cart → fill name + 10-digit phone (if required)
- [ ] Tap **Place Order** ONCE
- [ ] Order confirmation screen appears within 3 s
- [ ] Verify in Cash Register Report → Pending Payments: order is visible
  with correct total and customer name

### 3.2 Slow network cold start
DevTools → Network → "Slow 4G", Performance → 4× CPU throttle, Incognito.
- [ ] Open `/catalog/<slug>?table=<n>` from scratch
- [ ] Immediately (as soon as catalog items are visible) add an item and tap
  **Place Order** — do NOT wait for the page to "settle"
- [ ] First attempt succeeds (no "Invalid table selection", no
  "Failed to place order")
- [ ] If the underlying insert is slow, the button stays in its loading
  state — it must NOT silently fail

### 3.3 Direct table-link (race condition)
This is the regression that historically broke first attempts.
- [ ] Hard-reload `/catalog/<slug>?table=<valid_table_number>`
- [ ] Tap Place Order **before** the tables grid has obviously rendered
- [ ] Order still places successfully (the code path now falls back to a
  direct `store_tables` lookup keyed on `store_id` + `table_number`)

### 3.4 Transient backend hiccup
Simulate by toggling Network "Offline" for ~400 ms during the click, or by
running the test right after resuming Lovable Cloud (cold DB).
- [ ] First tap triggers the built-in single retry (~600 ms backoff)
- [ ] Order is created exactly once — verify no duplicate `order_number`
  in the DB (`select order_number, count(*) from orders group by 1 having count(*) > 1;`)

### 3.5 Re-entry safety
- [ ] Double-tap **Place Order** rapidly
- [ ] Only one order is created (the `submittingOrderRef` guard must hold)
- [ ] Button is disabled while `isSubmitting` is true

### 3.6 Loyalty link (post-order)
- [ ] After the order, open the loyalty link sent to the customer
- [ ] Page loads under the same Web Vitals targets as §2
- [ ] Stamp count reflects the new order exactly once (no double-credit on
  refresh — `localStorage` idempotency key + `inFlightCredits` guard)

### 3.7 E-bill link
- [ ] Open `/bill/<slug>/<order>?t=<token>` cold on Slow 4G
- [ ] Bill renders within the §2 budgets
- [ ] Totals, GST, packing, discount, payment method match the order row

---

## 4. Pass / fail rule

A change is **not** ready to ship if any of the following is true:

- Any §2 metric regresses by more than 15 % vs. the previous published build.
- Any §3 scenario shows a "Failed to place order" toast on the **first** tap.
- Any duplicate `order_number` appears across the test session.
- The initial `/catalog/...` payload re-includes admin / head-admin route code
  (regression of the lazy-loading split in `src/App.tsx`).

Record metrics + pass/fail per scenario in the PR description so future
regressions are easy to spot.
