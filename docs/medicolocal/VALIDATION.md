# Validation — 2026-11-27

## Passed
- Isolated PostgreSQL 17 fresh installation and repeat installation; 20 platform tables.
- SQL rule tests: all RLS, service grants, restricted helper, no browser account/password reads, Local-only offers/sales, exact current Local default durations/prices, public contact submission.
- Native SQLite 3 upgrade tests: old file retained byte-for-byte, medicine/batch/MRP/rack/manufacturer/unknown fields and bill totals retained, password unlock, repeat open, current backup and legacy backup restore.
- Full `cargo test --manifest-path src-tauri/local-core/Cargo.toml` suite passed: 33 tests (5 licence, 10 checkout, 18 storage).
- 36 focused frontend tests passed, including zero fetches for an empty Local medicine list, medicolocal/legacy adapter readback and nested bill relations.
- Preview compilation reports build OK.

## Not verified / not activated
- External shared-host schema/install — no external SQL was executed.
- Prefixed Edge Function deployment and authenticated end-to-end signup/payment/admin flow.
- The gated service sources are not an accepted payment or authentication release (README names the remaining work).
- Whole-app Local business-data network audit, native GUI/durable-save acceptance, signed licence issuance, Windows installer and physical printers.
- Existing records were not copied; user selected a fresh empty installation.
