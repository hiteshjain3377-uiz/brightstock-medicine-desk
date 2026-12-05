# POS clinical reference
- Render medicine drafts through MedicineStockFields with independent packing; derive new single batches from required batch/expiry fields and protect saved multi-batch history from ordinary form edits.
- Run expiry stock-outs through the server-verified admin batch transaction; retain zero-quantity batches and immutable batch history to prevent lost audits.
- Keep clinical references in versioned lazy assets, not store rows; substitutes follow explicit dataset links through current-store stock and shared variant-date checks with pharmacist acknowledgement, so reference facts never imply verified equivalence.
- Restore medicine-search focus after successful POS additions and dialog teardown; ignore closed hidden dialogs so barcode entry never steals the default focus.
- Route plain typing from non-editing POS controls to search via a scoped, cleaned-up key listener; explicit inputs, open dialogs, IME and modifier shortcuts retain their keys to protect billing entry.- Mount the POS camera dialog once outside the repeated cart layouts, with unique region IDs and serialized camera teardown; this keeps mobile previews and pending permission requests from creating competing streams.
- Keep medicine category defaults scoped to Inventory through the shared choices helper; reuse saved category IDs and create selected defaults through the existing store-scoped Local/demo-aware adapter only when saving, so opening the form never populates the catalog.
# Cash register
- Pharmacy Cash Register uses the Local/demo-aware client and summarizeCashRegisterSales; wallet/membership/counter logic was removed on purpose.
