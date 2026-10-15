# Customer Returns — new tab in Inventory

## What you get
A 4th tab in Inventory: **Inventory | Near Expiry | Stock Out History | Customer Returns**. Customer returns are kept in their own record, separate from stock-outs, so they never mix with wastage, damage or supplier returns.

## Recording a return ("New Return" button)
1. **Find the sale (optional but recommended)** — type or scan the order/bill number. The order's items appear with qty bought, price paid (after bargain/discount) and tax. Pick the item(s) being returned.
   - Can't return more than was bought, minus anything already returned on that order.
   - Without an order number, pick the item from the catalog (scan barcode or search) and enter the price manually.
2. **Per item**
   - Quantity returned
   - **Condition toggle: "Put back in stock" (sellable) / "Throw away" (not sellable)**. Sellable adds the qty back to stock (and makes the item available again if it was out of stock). Not sellable leaves stock unchanged.
   - Return reason: Wrong size/colour, Defective, Damaged in transit, Not as described, Changed mind, Expired, Other.
3. **Refund**
   - Amount refunded — pre-filled from what the customer paid (incl. tax) for those items; editable (for restocking fee / partial refund).
   - Refund mode: Cash, UPI, Card, Wallet, Store credit, Adjust against dues (khata), No refund (exchange).
   - Wallet / Store credit adds money to the customer's wallet through the grouped-branch wallet function; Adjust against dues lowers the customer's dues.
   - Cash refunds can be logged as cash-out on the current cash register so the till balance stays correct.
4. Customer name/phone pre-filled from the order; note; processed by.

## Customer Returns tab
- Summary cards: Returns count, Units returned, Total refunded, Restocked vs Discarded units.
- Filters: date range, reason, refund mode, condition, search (item / order number / phone).
- Table with each return; tap to see details. Print return slip (58/80mm/A4, same style as Stock Out print) and Export Excel.

## Also linked up
- **Orders**: an order with returns shows a "Returned" / "Partly returned" tag and the returned items.
- **Analytics**: Net sales = sales minus refunds (shown as a separate "Returns" line, original sales stay unchanged).
- **Customers**: return count per customer, to spot frequent returners.
- **Loyalty**: if the whole order is returned, the stamp from that order is taken back (existing revert logic).
- Discarded returns are optionally also written to Stock Out History as reason "Customer Return – discarded" so loss reports stay complete — off by default, you choose.

## Suggestions (not built unless you approve)
- **Exchange** flow: return + new item in one step, paying only the difference.
- **Return window** setting (e.g. 7 days) with a warning after it passes.
- **Return policy text** printed on the bill.
- Credit note number (CN-0001) on the return slip for GST-correct records.

## Technical details
- New table `salezy_customer_returns` (store_id, order_id, order_number, catalog_item_id, item_name, quantity, unit_price, tax_amount, restocked bool, reason, refund_amount, refund_mode, customer_name, customer_phone, note, performed_by, return_group_id, credit_note_number, created_at) + grants/RLS matching stock-outs. Migration file in `docs/host-migrations/2026-10-16_salezy_customer_returns.sql`, appended to the full install script; must be run once in the shared project.
- Stock update via `salezy_catalog_items.stock` increment only when restocked.
- Wallet via `apply_salezy_group_wallet_transaction` (type `refund`); dues via `salezy_apply_customer_due`.
- New files: `CustomerReturnsTab.tsx`, `CustomerReturnDialog.tsx`, `lib/customer-return-print.ts`; Local-plan routing added for the new table.
