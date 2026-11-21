# MEDIco daily fresh stock

## Installation
Apply `2026-11-21_medico_daily_fresh_stock.sql` to the existing operational MEDIco host, not the separate managed app service. It requires the existing receipt, batch bill commit and stock-movement audit updates. It is additive and does not replace POS deduction or expiry triggers.

The deployed `medico-manage-fresh-stock` app function verifies the current store-admin proof before reading or calling the service-only command. All three new tables are MEDIco-prefixed and inaccessible to unverified direct clients.

Enable **Settings → Modules → Daily Fresh Stock**. The default is off. Track existing medicines in **Inventory → Daily Stock**; opening stock is recorded without adding or changing stock. Continue using the existing **Add Stock** form to receive batches.

## Daily close
- Carry forward records an event only; it does not reset or extend expiry.
- Supplier return and waste remove whole base units from the selected batch, retain the batch and create existing stock-out/audit records. Returns create pending debit-note information, not a confirmed payment.
- Count correction is a signed whole-base-unit delta, with a required reason.
- Server transactions verify expected batch quantity, lock rows in order and reject stale/duplicate selections. Stable request IDs deduplicate retries and reject altered replay payloads.
- Switching off hides daily screens without deleting enrollment, audit or stock.
- Local stores keep device-only tracking and reports. Existing restrictions on verified Local batch adjustments remain: stock-removing and count-correction close actions are unavailable; carry forward leaves stock untouched.

## Reporting
Daily Report uses the configured business-day boundary. Opening stock before enrollment is not invented. Sales reuse the existing batch sale movements, not a second deduction. Report values are whole base units; waste cost is shown only when the movement price unit and purchase rate are recorded. Export Excel and printing use the same report data.

## Validation and limitations
Frontend safety/regression tests passed. A disposable PostgreSQL fixture verified additive SQL, decimal-zero whole units, multiple batch closes, retries, rollback, supplier debit-note cost and protected audit access. Demo receiving 20 units followed by waste of 3 exported closing stock 17; off/on retained the events. Phone navigation and daily stock screens were checked.

Live installation, authorized real-store receiving, real POS sales and real close readback are not verified: this environment has no direct access to the separate operational MEDIco host. Run `medico_daily_fresh_stock.test.sql` only in a disposable fixture, never on a real store.