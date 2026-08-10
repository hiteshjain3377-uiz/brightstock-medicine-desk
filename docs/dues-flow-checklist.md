# Dues Flow — End-to-End Verification Checklist

Run this every time the POS dues / khata code is touched. Each scenario must
pass on **all four surfaces**: POS dialog, Printable receipt, WhatsApp e-bill
(`/bill/:slug/:order`), and Order detail dialog (Orders tab).

## Setup
- Logged-in store with `gst_percentage` configured.
- A test customer with a known 10-digit phone.
- Seed a previous balance of **₹400** for that phone in `SALEzy_customer_dues`.
- Open `docs/host-migrations/002_dues_audit_log.sql` is applied (otherwise
  audit-log inserts will silently fail — by design).

---

## Scenario A — Clear All (no new due)
1. POS → add items totalling **₹300** (post-tax).
2. Enter the test phone → the **Previous Dues** panel shows ₹400.
3. Tap **Clear All** → CTA still reads `Pay ₹700.00` (300 + 400).
4. Price-breakdown panel shows:
   - `Previous Dues Cleared  +₹400.00`
   - `Amount Paid Now        ₹700.00`
   - **No** `New Due`, **no** `Outstanding`.
5. Confirm payment (Cash/UPI/Card).
6. **Toast** description contains all four lines.
7. **Printable receipt** dialog shows the dues block under the totals.
8. Open the WhatsApp link → **BillView** shows the same dues block.
9. Orders tab → open the order → detail dialog shows the dues block.
10. `SALEzy_dues_audit_log` has a row with `action = 'clear_all'`,
    `previous_dues_cleared = 400`, `new_due_amount = 0`,
    `remaining_dues_after = 0`.

## Scenario B — Partial Clear (no new due)
1. Items ₹300, previous balance ₹400.
2. Type **150** in the Partial field → CTA `Pay ₹450.00`.
3. Breakdown: `Previous Dues Cleared +₹150`, `Amount Paid Now ₹450`,
   `Outstanding After This Bill ₹250`.
4. Confirm Cash → toast lists all four numbers.
5. Receipt / BillView / Order detail all show the same block.
6. Audit log row has `action = 'partial_clear'`, `remaining_dues_after = 250`.

## Scenario C — Mark Due (no clearing)
1. Items ₹500. Previous balance ₹400, leave **Skip** selected.
2. Select **Mark Due** → CTA flips to `Due ₹500.00` (red).
3. Breakdown: `New Due -₹500`, `Amount Paid Now ₹0`,
   `Outstanding After This Bill ₹900`.
4. Confirm → **no receipt dialog** opens (by design for due sales).
5. Toast title = "Order marked as due", description lists all four numbers.
6. Orders tab → order shows On-Khata badge ₹500 and detail dialog has
   the dues block with `New Due ₹500` and `Amount Paid ₹0`.
7. WhatsApp e-bill is **not** sent for due-only sales (no receipt path runs),
   but the order is persisted and visible in BillView if reached directly.
8. Audit log row has `action = 'mark_due'`, `previous_dues_cleared = 0`,
   `new_due_amount = 500`, `remaining_dues_after = 900`.

## Scenario D — Mark Due + Clear All in the same bill
1. Items ₹500. Previous balance ₹400. Tap **Clear All** then **Mark Due**.
2. Breakdown shows both `Previous Dues Cleared +₹400` and `New Due -₹500`.
3. Outstanding = `max(0, 400 - 400 + 500) = ₹500`.
4. Audit log `action = 'due_and_clear'`.

---

## Validator (negative path)
Tamper with `clearDuesAmount` via devtools to exceed `previousDueBalance`
(e.g. set to 9999). On Confirm, `validateDuesBlock` should:
- block the order (no DB insert),
- show a destructive toast `Dues math error — order not placed`,
- log the failing fields to the console.

## Parity check (must hold)
For every successful order:
```
amount_paid              === bill_total + previous_dues_cleared - new_due_amount
remaining_dues_after     === max(0, previous_due_balance - previous_dues_cleared + new_due_amount)
all four values          >= 0
```
The same `getDuesBlock(...)` helper powers POS, PrintableReceipt, BillView,
and OrderManagement detail — so a mismatch on any surface means stale data
on the row, not a renderer bug.
