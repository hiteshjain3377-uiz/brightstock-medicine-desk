# Current-software isolation audit — 2026-11-27

## Rule
This software uses only its own Local accounts and records. Pharmacy stock, customers, bills and financial records stay on the pharmacy computer. No operation may fall back to MEDIco, MENUfy, SALEzy or CRM records, buckets or integrations. Settled records were not migrated or edited.

## Checked entry points
The audit read 190 frontend/shared-service files containing data access, plus all 23 prefixed service entrypoints. Common boundaries cover implementations that call the shared client directly and those that import the generated Cloud client. The exact import alias now takes precedence over the generic alias; the old resolver alone did not intercept those imports at runtime.

| Surface / flow | Code review result and future behavior | Runtime coverage |
|---|---|---|
| Head Admin login and dashboard session recheck | Uses only `medicolocal-verify-head-admin-login`; server compares saved new-account credentials | Real account reached dashboard; invalid login denied |
| Dashboard store directory, counters/KPIs, subscriptions and activity | Allowlisted `medicolocal_*` records via server-verified credentials | Dashboard opened with fresh-install zero records |
| Analytics, Subscriptions, Transactions, Plan Settings, Promo Codes, Store Directory, Support Tickets, Leads/Queries | Existing readers and writers route through the same product-only bridge; no legacy table fallback | Each tab opened; no page errors or normal bridge failures |
| Company, invoice, GST and country/plan settings | Scoped record updates; new bridge denies generic administrator credential changes | Unchanged invoice details saved, tab reopened and read back |
| Hero banners, dashboard banners, testimonials, Trusted By and section visibility | Product-only management allowlist; Head Admin authorization rechecked on server | Banners and Testimonials tab reads checked; image upload not exercised |
| Head Admin password change | Current saved password checked server-side; optimistic record-scoped update | Deployed; password deliberately not changed during verification |
| Website and management image uploads | Head Admin images go only through accepted asset service to `medicolocal-website-assets`; direct legacy bucket access denied | Code checked; upload and host bucket availability unverified |
| Head Admin access-code retrieval | Old secret-return endpoint not accepted; no generic bridge return of administrator code/password | Existing display shows not set; retrieval is intentionally unavailable |
| Public homepage, prices, countries, hero/dashboard banners, testimonials and visibility | Product-only public reads, active Local plans; public embedded private relations denied | Homepage opened without runtime errors |
| Contact submission and lead comments | Product-only bridge; public enquiry payload restricted to contact fields; other reads/writes need Head Admin | Code checked, no enquiry created |
| Create Store, Store Signup, subscription checkout/payment callback, OTP and recovery dialogs | Calls cannot use old endpoints; unaccepted signup/payment/recovery services fail closed | Code checked; end-to-end signup/payment unavailable |
| Store account/session and licence checks | Managed auth remains platform-managed; app-owned checks do not fall back to the other host; unaccepted services blocked | Code checked; no registered Local-store flow exercised |
| POS, Inventory, medicine batches/packing/reference, expiry, Daily Stock, Customers, Bills, returns, cash, dues, expense and reporting paths | Existing scoped Local/demo adapters retained. All storage-mode resolutions are Local; unresolved operational reads/writes rejected before network transport | Four Local adapter tests and four desktop-boundary tests passed; physical desktop not checked |
| Medicine reference/catalog extraction, stock/batch helpers, financial actions, order deletion/staff proofs and add-on dispatch | Unmapped online service names denied; reference assets remain app resources, not seeded inventory | Code checked; blocked services not represented as working pharmacy flows |
| Durable offline queue and old pending-order sync | Local-only mode prevents cloud draining; blocked-table proxy also prevents bill payload transmission | Local-only mode and pretransport denial tests passed; queued records not deleted |
| Head Admin realtime and auto-sync, manual Parent Integration, cross-software management | Legacy realtime and integrations disabled without deleting stored configuration; dashboard refresh uses verified bridge; retired multi-software tab removed | Network inspection showed only prefixed services |
| Platform database helpers and policies | Reviewed installation SQL: 20 product-only platform tables, grants/RLS, namespace helpers and Local plan validation; no online pharmacy business tables | No schema/permission changes in this request |
| Prefixed background/email/payment/recovery functions | Read all 23 entrypoints; only five accepted Head Admin services deployed. Other staged functions retain the release gate and cannot be invoked through app routing | Staged functions not activated or represented as verified |

## Verification
- 19 tests passed: namespace, accepted services, embedded-relation boundaries, recursive secret removal, pretransport denial, Local-only mode, Local adapters and desktop boundary.
- Real Head Admin browser sign-in, all listed tabs, unchanged settings save/readback and public homepage: zero page errors.
- Direct server requests to old MEDIco, MENUfy, SALEzy, CRM and online Local bills rejected; anonymous private settings and invalid login rejected.
- Normal UI traffic used only `medicolocal-*` services; intentional negative tests were separately identified.
- No old accounts, stock, settled bills, paid subscriptions, sent emails, refunded/closed records or example data were changed.

## Remaining unavailable operations
Paid signup/payment finalization, OTP/recovery, licence issuance, store-session parity, store uploads and physical Windows/printer/native durability acceptance need their existing security/parity work before activation. They are blocked, not silently redirected to another software. Head Admin secret-display retrieval remains unavailable rather than returning credentials.