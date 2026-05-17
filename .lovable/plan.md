# Customer Dues (Khata) from POS

Let the admin mark an order (or part of it) as "due" at POS. The unpaid amount sticks to the customer's phone, follows them on their next visit, and can be cleared (fully or partially) on any future bill — with every surface (e-bill, printed receipt, order view, customer tab) showing it.

## User flow

1. **At POS — current order is unpaid**
   - After building the cart, the cashier picks payment method. New option: **"Mark as Due (Khata)"**.
   - Customer name + phone become **required** (we need an identity to attach the debt to).
   - On confirm: order saves with `payment_status = 'due'`, `due_amount = total`, `amount_paid = 0`. A row in `menufy_customer_dues` is upserted (or its `balance` incremented).

2. **At POS — returning customer with an existing balance**
   - The moment the cashier enters a phone number that matches a customer with `balance > 0`, a banner appears:
     > **Previous dues: ₹X,XXX.XX** — [Add to dues] [Clear dues] [Partial clear]
   - **Add to dues**: today's items go on Khata too → new balance = old + today's total.
   - **Clear dues (full)**: customer pays today's items + entire previous balance. Bill shows two line groups: "Today's items" and "Previous dues cleared". Final amount = today + dues. Balance → 0.
   - **Partial clear**: cashier types an amount to settle now; remainder stays on Khata. Bill reflects exactly what was paid vs what rolled forward.
   - **Skip / pay today only**: pays today's bill normally; previous dues remain untouched (banner stays for next visit).

3. **Customer tab**
   - New column **"Dues"** beside **Orders** showing current balance (red chip if > 0, "—" if zero).
   - Clicking the chip opens a small history panel: every due-add and due-clear event with date, order #, amount, running balance.

4. **Bill surfaces** (e-bill, printed receipt, order view, BillView shared page)
   - When an order touches dues, the bill prints an extra block:
     ```
     Today's Total:        ₹450.00
     Previous Dues:        ₹1,200.00
     ─────────────────────────────
     Grand Total Paid:     ₹1,650.00
     Remaining Dues:       ₹0.00
     ```
   - When marked-as-due: shows `Amount Due: ₹450.00`, `Paid: ₹0.00`, balance carried forward.

## Technical plan

### 1. Schema (host Supabase project `anetgvxlfdtyjdtzjmsa`)

Since app tables live on host, I'll produce a SQL script for you to run on the host project (same pattern as prior migrations). New objects:

- **`menufy_customer_dues`** — one row per (store_id, customer_phone)
  - `id`, `store_id`, `customer_phone`, `customer_name`, `balance numeric(12,2) default 0`, `last_due_at`, `last_cleared_at`, `created_at`, `updated_at`
  - Unique index on `(store_id, customer_phone)`
- **`menufy_customer_due_ledger`** — append-only audit
  - `id`, `store_id`, `customer_phone`, `order_id`, `event_type` ('add' | 'clear_full' | 'clear_partial'), `amount`, `balance_after`, `created_at`, `created_by`
- **Columns on `menufy_orders`**:
  - `due_amount numeric(12,2) default 0` — amount carried forward from this order
  - `previous_dues_cleared numeric(12,2) default 0` — amount of old dues this order settled
  - `amount_paid numeric(12,2)` — actual paid today (= total + previous_dues_cleared − due_amount)
  - `payment_status` already exists; add `'due'` and `'partial'` values to allowed set
- **RLS**: same pattern as `menufy_orders` (store-scoped via existing helpers)
- **DB function `apply_customer_due(_store_id, _phone, _name, _order_id, _add, _clear)`** — atomic upsert + ledger insert + balance update inside one transaction so concurrent POS terminals can't race.

### 2. Frontend — `src/components/cafe/POSBilling.tsx`

- Add `paymentMethod === 'due'` branch in the existing payment selector.
- New `useEffect` watching `customerPhone` (debounced) → query `menufy_customer_dues` → set `previousDueBalance`.
- Render the **Previous Dues banner** above checkout with three actions: Add / Clear / Partial.
- Wire `due_amount`, `previous_dues_cleared`, `amount_paid` into the order insert.
- After order success, call `apply_customer_due` RPC.

### 3. Bill math — `src/lib/order-math.ts`

Extend `OrderTotals` with:
```ts
previousDuesCleared: number;
newDueAmount: number;
grandTotalPaid: number;       // total + previousDuesCleared - newDueAmount
remainingDues: number;        // balance after this order
```
All four bill renderers (`PrintableReceipt.tsx`, `BillView.tsx`, `whatsapp-bill.ts`, OrderView dialog inside `OrderManagement.tsx`) get the same new block — single source of truth.

### 4. Customer tab — `src/components/cafe/CustomerManagement.tsx`

- Join `menufy_customer_dues` into the existing customer aggregation by phone.
- New **Dues** column between Orders and Stamps.
- Click → dialog reading `menufy_customer_due_ledger` for that phone.

### 5. Order view — `src/components/cafe/OrderManagement.tsx`

- Show a **Due** badge on order cards where `due_amount > 0` or `previous_dues_cleared > 0`.
- Order detail dialog renders the same bill-math block.

### 6. Verification (I will run end-to-end after implementation)

I'll use the browser to walk the full flow on the live preview:

1. Create cash order for "TestKhata / 9999900001" → mark as **Due ₹500** → assert customer row shows Dues ₹500, ledger has 1 'add' entry, printed receipt + e-bill + order view all show "Amount Due ₹500".
2. Second order ₹300 same phone → banner appears with ₹500 → choose **Add** → assert balance ₹800, ledger 2 entries.
3. Third order ₹200 → choose **Clear full** → assert paid = ₹1,000, balance = 0, bill prints "Previous Dues ₹800 / Grand Total ₹1,000 / Remaining ₹0".
4. Fourth order ₹100 → mark Due → balance ₹100. Fifth order ₹50 → **Partial clear ₹80** → assert paid ₹130, balance ₹20.
5. Refresh Customer tab → Dues column = ₹20, ledger shows all 6 events with correct running balance.
6. Screenshot each receipt surface (print preview, BillView URL, WhatsApp text) and confirm the dues block renders identically.

If any step fails I iterate and re-test until all 6 pass.

## What I need from you before building

**Confirm schema goes on host project.** Since the app data lives on `anetgvxlfdtyjdtzjmsa` (not Lovable Cloud), I'll generate one SQL script you paste into the SuperAdmin/Hub project's agent (the one connected to host) to create the 2 tables + 3 order columns + RPC. Then I implement all frontend + edge-function changes here. Sound good?
