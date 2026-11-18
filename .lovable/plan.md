# MEDIco: Add Stock, Batch Prices and Stock History

## Goal
Build the functionality in all seven images, especially images 5–7: one medicine with multiple batches, a dedicated **Add Stock** action, batch-wise stock-out, and billing based on the batch actually sold. Preserve existing medicines, bills, packing, pharmacy calculations and access safeguards.

**No implementation before approval; actual duplicate consolidation needs separate confirmation.**

## 1. Recommended approach for your current system

Existing batches, FEFO, stock-out and thresholds will be extended, not replaced.

Use the screenshots’ three logical parts without replacing existing tables:

- **Medicine:** retain the existing medicine record and its ID, category, manufacturer, rack, packing, barcode, tax and minimum stock.
- **Batches:** extend the existing saved batch records with MRP, purchase rate, optional MFG date, supplier and status. Keep stable batch IDs.
- **Stock movements:** add an append-only MEDIco stock-history table covering additions, sales, customer returns, supplier returns, write-offs and adjustments.

Stored total stock remains all physical batch units; **sellable stock** is calculated separately from active, unexpired batches. Expired stock stays visible for write-off, never silently disappears.

## 2. Add Stock / New Batch

Add a **+ action with an “Add Stock” tooltip** beside Stock Out, Edit and Delete on each medicine. Also make it reachable from Low Stock and the expanded batch view.

Prefill the medicine and packing:

| Field | Behaviour |
|---|---|
| Batch Number | Required; trim outside spaces and uppercase for matching |
| Expiry Date | Required |
| MFG Date | Optional; cannot be later than expiry |
| Quantity and unit | Required positive whole quantity; supported pack/box/base-unit choices use existing conversions |
| MRP | Required; clearly labelled per selected pack/base unit |
| Purchase Rate | Optional; clearly labelled with its pricing unit |
| Supplier | Optional name; no separate supplier-management module |

Display converted base quantity and price basis before saving.

### Batch matching and conflicts

- **New normalized batch number:** create a batch.
- **Same batch number, same expiry and same price basis/MRP:** add quantity to that batch, retaining its ID. Record each delivery's supplier and purchase rate in movement history; do not overwrite earlier purchase evidence.
- **Same number and expiry, different MRP:** show old/new MRP and require a deliberate choice. Recommended action: keep the incoming quantity as a separate price lot under the same displayed batch number, so the old remaining stock retains its original MRP. Do not silently reprice old stock.
- **Same number, different expiry:** block the initial save and show both dates. Let the admin correct it or explicitly confirm a separate batch record; preserve both IDs and record the confirmation.
- **Expired incoming stock:** do not receive it as active sellable stock; show a warning and allow only an explicitly confirmed quarantined receipt for tracking/return.
- Save quantities, derived totals and history together. Repeated clicks/retries must not add stock twice.

**Add Medicine**, including extra medicines, retains required batch/expiry and optional MFG; initial stock creates a batch/opening movement. Detail edits cannot replace batch quantities/history.

## 3. One Medicine Row, Expandable Batches

Show one row per medicine ID, with sellable stock such as “27 Strips + 5 Tablets.” An expand arrow reveals batch number, MFG, expiry, remaining stock, MRP, purchase rate, supplier and status. Distinguish expired/quarantined batches and retain zero-quantity history. Show an active batch-price range when MRPs differ.

Zero sellable stock cannot be enabled. Restocking must not silently enable a deliberately disabled medicine.

### Existing duplicate medicines

Never merge by name alone: strength, manufacturer, barcode, packing and content size may distinguish products.

- Add Medicine/import preview warns of matching existing medicines and offers **Add Stock**.
- Existing duplicates get a review preview with identity, packing, batches, prices and totals.
- Require confirmed compatible identity/packing and no pending writes/active carts. Ambiguous products stay separate.
- Confirmed consolidation transfers remaining batches once, preserves origin IDs and archives old rows. Never delete rows or rewrite past bills/returns/stock-outs.
- Reports resolve the approved alias mapping for product-level aggregation without double-counting or changing saved financial totals.

## 4. Batch-wise Stock Out and History

Reuse the existing verified-admin stock-out transaction. Inventory opens batch selection; Near Expiry prefills the selected batch. Allow partial/multiple removals with fresh stock checks. Preserve current reasons and required supplier/notes, debit notes and refund statuses.

Deduct only selected batches, retain zero-quantity records, and append actor/time/reason/before-after/cost snapshots. Never create duplicate expenses or refunds. Add a **Stock Movements** subtab with dates, medicine/batch search, type filters and links to existing bills/returns/write-offs. Record opening balances explicitly; never fabricate past purchases or unknown historical prices.

## 5. POS: FEFO with the Correct Batch Price

- Preserve medicine search, scanning, substitutions, editable quantities and pack/loose choices.
- Allocate active unexpired batches by earliest expiry, with stable tie-breaking; exclude expired, quarantined and written-off stock.
- Price from the allocated batch's MRP and explicit pack-price basis. Preserve existing extra pack options; loose prices use current base-unit conversions.
- Split a sale spanning batches into separate bill lines with batch ID/number/expiry, consumed base units, pack size and original MRP snapshots.
- Sealed packs require compatible pack-sized allocations within a batch: never combine different-batch loose remnants into a sealed strip. Loose sales may span batches.
- Preserve authorized bargain prices, GST inclusive/exclusive, promotions, membership minimums, wallet/dues safeguards and round-off. Apply bill-level adjustments once across split lines.
- Revalidate stock/status/prices at checkout. Changed allocations/prices require refreshed customer confirmation before payment, never a silent new total.
- Commit bill lines, deductions and movements atomically with retry protection. Disable double deduction from the previous trigger.

## 6. Returns, Alerts and Compatibility

**Returns/corrections:** restore eligible returns to their original batch, not just the total. Expired/unverifiable returns stay non-sellable. Old bills without batch identity retain refund handling but cannot silently restock an arbitrary batch. Quantity edits use audited delta allocations. Preserve the current bill-deletion policy: deletion does not restock. Only an explicit existing return/stock-reversal action changes inventory and appends a movement.

**Alerts:** retain **15 / 30 / 60 / 90 days** in Near Expiry, showing each remaining batch separately. Low Stock uses the sum of active unexpired base units against each medicine's saved minimum/unit or the existing global fallback. Reuse the same eligibility rules in POS, Inventory and substitute suggestions. Do not restore the removed dashboard expiry bell.

**Other stock writers:** align Excel/receipt/integration imports, edits and returns with shared transactions. Medicine suggestions remain reference data, not inventory.

**Local/demo:** preserve isolated adapters; use device-local validation, price snapshots and history where supported. Never send their data to live services. Existing Local batch stock-out restrictions remain.

**Offline Cloud billing:** preserve queues and completed totals; save exact batch allocations/movement IDs. Conflicting expired, depleted or repriced batches require reconciliation, never silent repricing, discarded bills or double deduction. Live restocking/consolidation requires connectivity; resolve pending queues before activation.

## 7. Delivery and Rollout

1. Build shared batch normalization, prices, allocation and movement helpers on existing packing conversions.
2. Supply an additive MEDIco-only operational-host SQL update with immutable movements, batch/order snapshots, scoped transactions, grants/RLS and retry protection. Server-verified authorization remains mandatory.
3. Preserve legacy IDs and quantities. Mark prices copied from current medicine defaults as legacy fallback, not verified historical MRP. Keep old catalog fields for compatibility.
4. Update every stock writer and guard activation on host capability; never silently discard unsupported metadata or use unaudited writes. Prevent double deduction by the old trigger.
5. Build Inventory restocking/batch/history views, shared Admin/counter POS and receipts, then reviewed duplicate consolidation.
6. Deliver incremental SQL, updated full-install SQL, backup/preflight checks and rollout instructions. Menufy, CRM and SALEzy remain untouched.

Operational medicine tables reside on your separate connected host, not the managed email database. Install the SQL there before real-store activation. Live verification requires authorized host access; demo results are not proof of live billing.

## 8. Acceptance Checks

Test same-batch merging and price/date conflicts; 2 strips of 10 = 20 tablets; independent multiple-medicine entry; concurrent counters; duplicate retries; FEFO and batch-priced split lines; sealed-pack limits; GST/discount/membership/round-off totals; partial stock-out and immutable zero-quantity history; original-batch returns and corrections; 15/30/60/90-day alerts; low-stock units and availability; reviewed duplicate consolidation; desktop/phone flows; Local/demo isolation; offline reconciliation; authorization and transaction rollback.

Verify Add Medicine → Add Stock → checkout → receipt → Bills → stock/history readback with real input. Keep unsupported live-host checks explicitly outstanding.

**Approval requested:** implement this staged, compatible plan. Consolidating actual existing duplicate medicines still requires explicit confirmation of the selected records.
