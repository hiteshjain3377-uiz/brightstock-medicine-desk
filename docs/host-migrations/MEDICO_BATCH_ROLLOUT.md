# MEDIco batch update: implementation status

## Implemented
- Add Stock from Inventory and Low Stock, required batch/expiry, optional MFG, unit conversions, supplier/cost and explicit conflict lots.
- Expandable batches, sellable stock, active batch-price ranges and duplicate review without automatic consolidation.
- Batch-price cart splitting, saved batch trace text on receipts, isolated Local receipt transactions and verified host receipt/checkout endpoints.
- Immutable movement storage, opening/receipt/sale/stock-out audit definitions and selected-batch cost snapshots.

## Host installation
The operational host is separate from this project's managed database. Read-only inspection found medicine/bill batch columns but no `medico_stock_movements` table. No operational migration or real medicine change was performed.

After a backup and staged validation, apply in this order:
1. Existing corrected batch stock-out/FEFO update.
2. `2026-11-18_medico_stock_receipts.sql`.
3. `2026-11-18_medico_batch_bill_commit.sql`.
4. `2026-11-18_medico_stock_movement_audit.sql`.

Use the migration tool for any database managed by this project; these files target only the separately connected operational host. Do not apply them to unrelated `stores`, `menu_items` or other software tables. Existing batches are not automatically merged and historical purchases are not fabricated.

## Not yet complete — do not treat as full production activation
- Full original-batch customer-return/refund atomicity and audited quantity-edit deltas need the operational transaction contract; current batch restocking via ordinary returns is blocked before financial side effects rather than corrupting stock.
- Batch-priced Cloud offline command queuing/reconciliation is not yet implemented. Such checkout requires connectivity; existing ordinary offline billing queues are unchanged.
- Server FEFO revalidation of stale previews, allocation-specific sealed-pack checks, all inbound integration stock writers and full Local mixed legacy/variant billing need completion before general rollout.
- Duplicate review does not merge records. Actual consolidation and report alias mapping await explicit selection/confirmation and a host data audit.
- Full-install SQL has not been amended with these staged definitions; do not represent the old installer as containing this update.
- No authorized real-store checkout, live host migration, counter payment, physical phone install or multi-counter race test has been verified.

## Validation so far
Focused helper/regression tests passed, including batch splitting, expiry/status, unit conversion, MRP conflicts, identity separation, tax/order math and legacy offline queue tests. Disposable PostgreSQL checks cover receipt merging/retries, fractional rejection, immutable history, atomic bill rollback and stock-out movement readback. Demo browser verified restock/history, desktop/phone forms and a three-batch cash bill at 867.30 with receipt batch details.