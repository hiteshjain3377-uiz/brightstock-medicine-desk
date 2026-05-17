# Fix "Mark Due" checkout flow in POS

## Current behavior (verified in `src/components/cafe/POSBilling.tsx`)

- Selecting **Mark Due** sets `paymentMethod = "due"` and adds the full grand total to the customer's khata (correct).
- The bottom CTA always reads `Pay ₹X` regardless of method (line 1925).
- After checkout, `setShowReceipt(true)` always opens the Receipt dialog (line 1088), even for fully-due sales where no money was collected.

The user wants:
1. When `paymentMethod === "due"`, the CTA should read **`Due ₹X`** instead of `Pay ₹X`.
2. A due sale should **not** generate any bill / receipt UI (no receipt dialog, no print prompt). The order still saves to DB and the khata still updates — only the bill/receipt surface is suppressed.

## Changes

**File: `src/components/cafe/POSBilling.tsx`**

1. **Line 1925** — CTA label:
   - Replace the hardcoded `Pay ${cs}${getTotal()...}` with a conditional that returns `Due ₹X` when `paymentMethod === "due"` and `Pay ₹X` otherwise. Keep the `Processing...` state untouched.

2. **Lines ~1087-1090** — Post-checkout flow for due sales:
   - If `paymentMethod === "due"`, **skip** `setShowReceipt(true)` and instead run the same reset logic used by `handleSkipPrint` (clear cart, customer fields, table, promo, dues inputs, refetch). Show a toast like `Order #X marked as due — ₹X added to khata`.
   - For all other payment methods, keep existing behavior (open receipt dialog).

3. No DB / schema / backend changes. The order row is still inserted (so analytics, dues ledger, and the customer's khata history continue to work). Only the on-screen receipt is suppressed for due sales.

## Verification steps after implementation

1. Open POS → add items → enter a 10-digit phone → tap **Mark Due**.
   - CTA should now read `Due ₹573.48` (red button).
2. Tap the CTA.
   - No receipt dialog should appear.
   - Toast confirms the order was marked as due.
   - Cart and form reset.
3. Reopen the same customer in the cart — the new due amount should appear in the previous-dues balance.
4. Repeat with **Cash / UPI / Card** — CTA stays `Pay ₹X` and receipt dialog opens as before (regression check).
5. Mixed case: enter a "clear old dues" amount and select Cash — should still print receipt (only `payment_method === "due"` suppresses receipt).

## Out of scope

- No change to dues math, RPC, ledger, or analytics.
- No change to the receipt template itself.
- No change to other POS variants (cloud/comic/etc. menu themes) — this is the cafe POS billing dialog only.
