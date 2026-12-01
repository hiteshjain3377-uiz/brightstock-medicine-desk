# WhatsApp sharing
- Route bill, membership and loyalty sharing through whatsapp-share with HTTPS destinations and a MEDIco-specific reusable tab; keep existing bill snapshots and storage adapters so imports cannot change pharmacy pricing or cross into another product's tables.
- Load reminder templates through the store-scoped read-only helper with optional host reads and isolated Local/demo caches; reminder previews never save templates or imply confirmed WhatsApp delivery.
- Apply Inventory category packing defaults through the pure medicine-packaging helper only to untouched drafts; preserving custom entries avoids prompts and stock reinterpretation during React updates.

# Final total rounding
- Keep optional rounding in shared money/order helpers and protected store preference storage; apply after pharmacy taxes and discounts and derive receipt adjustments from saved totals so old bills do not change.

# Medicine spreadsheets
- Keep medicine Excel export, templates and imports in medicine-excel using whole-base-unit packing and required batch/expiry validation; reuse guarded store-scoped catalog saves so imports cannot silently lose pharmacy fields.

# Batch restocking
- Receive stock through medicine-stock-service with stable request IDs, server-scoped atomic receipts or device-local transactions; preserving batch metadata and separate conflict lots prevents stale edits and MRP changes from corrupting stock history.
- Daily fresh stock observes the existing medicine batch ledger and never adds a sale deduction or expiry override; verified idempotent close commands and enrollment snapshots keep module visibility independent of pharmacy stock safeguards.
# MEDIco Local namespace cutover
- Route prefixed platform reads/writes through the verified medicolocal bridge only after explicit deployment acceptance; unmapped pharmacy resources must never fall through to online tables. The cutover switch is configuration, never authorization.
- Preserve IndexedDB names and auth storage keys across namespace upgrades; adapter aliases and native SQLite migration keep existing records discoverable.

# Branding
- Bundle software logo/icon as real imported files in src/lib/brand.ts and keep src-tauri/icons derived from the MEDIco icon; CDN asset URLs do not load inside the offline desktop app.
