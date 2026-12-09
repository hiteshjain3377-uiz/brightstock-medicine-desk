# Installed apps (Windows + Android) — online pictures and phone data
- [x] Ask once where to save data on the phone, reopen it without asking, and sign every APK with one fixed key so updates keep data.
- [x] Load CDN pictures and medicine-name data in installed apps from the published site.
- [x] Banners: owner will upload new Local banners from Head Admin (old MEDIco banners not copied).
- [ ] Owner checks on a real phone and PC that a test bill survives a full close and reopen; this sandbox cannot run the installed apps.

# Head Admin Local subscriptions
- [x] Fix Local assignment and require a 3/6/12-month subscription during Add Store, without a free trial.
- [x] Verify real Head Admin assignment/readback, disposable new-store subscription and store login; PHARMA LOCAL assigned the owner-selected 3-month plan. Windows installer must be rebuilt; native/licence release gates remain below.

# Current software-only medicolocal activation
- [x] Route this app's platform tables/services exclusively to medicolocal; reject device/business data before transport, disable legacy storage/realtime/integration fallbacks and retain Local adapters.
- [x] Activate and verify the new Head Admin login, scoped dashboard/tab reads and unchanged settings save/readback; keep unaccepted payment/recovery/desktop actions safely blocked.
- [x] Document acceptance limits and verify 19 isolation/Local tests, real Head Admin flow, public homepage and denied cross-product/anonymous requests; zero runtime errors.
- [x] In-app Local plan renewal with Razorpay (web, Windows, Android) via medicolocal-renew-subscription.
- [ ] Complete remaining paid signup/payment (Create Store / Store Signup checkout still staged), account recovery, licence and desktop acceptance — existing staged implementations need security/parity work and Windows/printer acceptance; they remain unavailable rather than using another product.

# medicolocal namespace and complete installation package
- [x] Approval received; user confirmed a fresh empty installation. Existing MEDIco and other products remain untouched; no record-copy script shipped.
- [x] Deliver tested Local-only online platform SQL (20 tables), grants/RLS/functions/triggers, storage API setup/policies, private admin bootstrap, resource map, native v3 medicolocal file/backup upgrade and guarded frontend/service sources.
- [x] Verify isolated PostgreSQL fresh/repeat install and rule assertions; native suite and 36 frontend/Local/pharmacy regressions pass. No connected-host mutation or payment initiated.
- [ ] Verify remaining account/payment flows — Head Admin and software-only routing are active and verified; country/company/pricing configuration and unaccepted account/payment services remain pending.
- [ ] Complete secure fresh signup/payment finalisation, recovery/session/private-bridge parity and desktop network/release acceptance before enabling cutover; staged sources are not a production release, blockers are documented in docs/medicolocal/README.md.

# Local desktop database redesign — approval first
- [x] Review uploaded folder-based SQLite reference and existing browser/desktop adapters; prepare an isolated Local-plan redesign with future module upgrades and no pharmacy-data cloud sync.
- [x] Confirm one pharmacy computer first, with future LAN-counter expansion only.
- [x] Obtain plan approval for the single-computer native SQLite path without changing Starter/Pro.
- [x] Implement independently tested SQLite files, local unlock, versioned upgrades, consistent backups/import/restore/relocation, signed-lease verification and initial atomic batch checkout; 30 native tests pass. No live Local cutover.
- [x] Add isolated native maintenance entry/commands, disable production packaging and add Local-only browser data export; web runtime and existing browser records remain unchanged. 35 focused browser/cloud/pharmacy regressions pass.
- [ ] Complete operational desktop repositories, mixed billing, financial ledgers/returns, signed-lease issuance and native activation; these implementations are incomplete and block production command registration.
- [ ] Complete secure native capability/CSP policy, encrypted/scheduled second-location backups, full import reconciliation and no-business-data network acceptance; current foundation does not cover these release gates.
- [x] Run full Local screens in the desktop app: data-folder setup/unlock gate, every Local save mirrored into the pharmacy data file, file loaded on unlock, existing computer data copied on first setup; GitHub Windows installer workflow added.
- [ ] Validate Windows installer, signed release and physical printers; Windows/native GUI tooling, signing credentials and physical printer hardware are unavailable here. Retain existing Local access until all acceptance gates pass. Detailed handoff: docs/local-desktop-status.md.

# Daily fresh stock — MEDIco batch integration
- [x] Add default-off module setting and Daily Stock, Daily Close and Daily Report views using existing medicine batches, without variant enrollment or changes to POS deduction; shared Help/assistant guidance added.
- [x] Deploy verified, idempotent close commands, whole-unit corrections and retained audit history; stage additive MEDIco-only SQL for the separate operational host. Existing Local verified adjustment restriction retained.
- [x] Test receive/close/report, off/on retention and phone navigation: 20 daily-stock tests plus 34 medicine regressions pass; disposable PostgreSQL validates multi-batch rollback/retries/audit/debit-note cost. Demo receives 20 base units, wastes 3, exports closing 17 and retains history off/on; phone has no page overflow or page errors.
- [ ] Install the connected-host daily-stock SQL and verify authorized live-store receive/POS/close/report; the separate operational host is unavailable here. No live pharmacy stock or bill was changed.

# Batch restocking and traceability — approval first
- [x] Review the seven reference images and current batch, stock-out, packing, billing and offline safeguards.
- [x] Plan approved; implemented Add Stock, expandable batches, unit/MRP conflicts, duplicate review, batch-priced cart/receipts and staged host receipt/checkout/audit definitions. Demo three-batch cash receipt verified at 867.30; focused regression and disposable transaction tests passed.
- [ ] Activate and verify on the separate operational host: required movement/transaction update is not installed; no live stock/bill change was made.
- [ ] Complete original-batch returns/edit deltas, offline batch command reconciliation, server FEFO/pack revalidation, inbound integration writer alignment and full Local mixed billing before production rollout; host transaction installation/validation is the current dependency. Current batch return restocking and offline batch-priced checkout fail safely rather than corrupting stock.
- [ ] Execute duplicate consolidation/report aliasing only after explicit confirmation of actual records; review UI makes no changes.
- [ ] Amend full-install SQL only after the remaining transaction paths and deployment checks are complete; current staged update is not a complete replacement installer.

# Medicine Excel tools
- [x] Align export, blank template and bulk upload with current medicine fields, packing conversions, optional MFG/minimums and required batch/expiry; retain existing guarded store-scoped saving and report failed rows without hiding discarded fields.
- [x] All 47 spreadsheet/packing/minimum/date tests pass. Browser downloads a blank pharmacy template with option guidance, uploads two independent medicines, exports packing/content/batch details and shows 7 strips against the saved 8-strip low-stock minimum; no page errors, latest build OK.
- [ ] Verify authorized real-store imports on the separate operational host; access is unavailable and populated new fields require the existing host updates. No database migration or real stock change was made.

# Uploaded round-off update
- [x] Add saved default-off final-total rounding, shared POS/customer billing, signed receipt adjustments and shared Help/assistant guidance without replacing pharmacy calculations. Local preferences use the existing device settings adapter.
- [x] Apply service-only MEDIco Cloud preference storage and deploy password-verified saving; deployed service rejects invalid store IDs with 400.
- [x] All 80 rounding/persistence/GST/order/membership/packing/report regressions pass; demo save/reopen, ₹29.50 → ₹30.00 payment/receipt and Bills readback after disabling rounding verified with no page errors; latest build OK.
- [ ] Verify authorized real-store save and checkout, cross-device and public customer checkout: separate operational-store access is unavailable. Phone-specific new-setting navigation was not completed; no phone verification claimed. Imported historical GST-mode inference remains ambiguous when inclusive and exclusive amounts round to the same number; saved grand totals are unchanged.

# Razorpay credentials update
- [x] Securely replace both existing Razorpay credentials; all five payment functions use the shared environment values.
- [x] Redeployed all five affected functions; Razorpay accepted the new credentials and created an unpaid INR order with the exact requested amount. All 7 verification/pending-routing regressions pass; build OK. No charge initiated.
- [ ] Verify a completed payment and subscription/add-on activation; requires a user-completed Razorpay checkout, without initiating a charge during diagnostics.

# Inventory expiry options and category selection
- [x] Added 15-day Near Expiry alongside 30/60/90; regression verifies expired/day-15 inclusion and day-16/empty-stock exclusion.
- [x] Removed category confirmation from all medicine state updates; custom packing/stock remain intact and untouched drafts retain presets. All 33 focused tests pass and browser verifies repeated extra-medicine category changes preserve a 15-unit strip and quantity 7 without prompts; build OK. Live-store access remains unavailable as tracked below; no schema or saving changes.

# Medicine low-stock alerts
- [x] Replace Variant Alerts with Low Stock; add independent medicine minimums and base/pack/box unit selection with a global fallback, sellable-stock comparisons and zero-stock availability protection.
- [x] Tested calculations and populated demo add/edit/alert flows: 3 strips against minimum 5, saved minimum readback, zero-stock warning and phone layout without page overflow. Supplied additive connected-host SQL.
- [ ] Apply minimum-stock SQL and verify live-store saves on the separate connected operational host; direct host access is unavailable.

# Selected-batch stock-out decimal fix
- [x] Source-reviewed medicine entry/packing, batch and ordinary stock-outs, shared admin/counter POS, substitutes, expiry alerts/polling, returns/restocking, stock/history/print reports, inbound inventory integration, Local/demo storage, offline queue/reconnect, stock-out/refund RPCs and MEDIco install SQL. Decimal-zero values are handled through Number/numeric arithmetic; fixed ordinary stock-out truncation and stale batch casts in MEDIco installation SQL, which now ends with the corrected batch/FEFO definition. Unrelated SALEzy migration files were left unchanged. No settled records, permissions, settings or example data changed.
- [x] Passed 64 focused frontend regressions plus disposable PostgreSQL decimal/rollback/audit/expiry tests. Browser selected-batch damage and supplier return read back 150→147→145 with matching history; phone has no page overflow or page errors. Live-store completed adjustment remains unverified until host SQL is applied; Local/demo adapters were read/tested, not live-device checkout.
- [x] Fixed numeric stock parsing in batch adjustments and FEFO; disposable PostgreSQL tests reproduce 175.000 stock, remove 3 to retain 172, sell 2 to retain 170, and reject fractional units without rounding. Existing rollback/audit/expired-sale checks and 17 frontend regressions pass; build OK.
- [ ] Apply the correction on the connected operational host and verify live stock-out; direct SQL access to that separate host is unavailable.

# Expiry actions and simplified medicine entry
- [x] Removed separate batch forms for all medicines; required batch/expiry fields create single saved batches, legacy batches remain protected, and alerts have 30/60/90-day filters.
- [x] Added selected-batch partial returns/write-offs/damage adjustments, verified admin function, immutable history, supplier debit-note numbers, base-unit purchase-cost loss and expired-stock POS guards. Optional clearance pricing was not added.
- [x] Passed 61 regressions and disposable PostgreSQL tests for atomic rollback, scoped stock limits, immutable history, service-only access and FEFO/expired-sale blocking. Populated demo partial damage and selected supplier return read back quantities, loss and debit-note history; phone has no page overflow and no page errors.
- [ ] Apply `2026-11-17_medico_batch_stock_out.sql` on the separate connected operational host and verify authorized live-store stock-out/checkout. This Cloud has no MEDIco operational table; host SQL access is unavailable. Local-store verified batch writes are disabled rather than sent to Cloud; manager delegation is unavailable because current sign-in supports admin/counter only.

# Add Medicine required fields
- [x] Hide variants on all new-medicine forms, require independent batch numbers and expiry dates (or complete batch rows), keep MFG optional, and rename Add another medicine. Existing variant editing remains intact.
- [x] All 16 field/stock/batch regressions pass; dashboard checks show no new-entry variants, independently block missing batch/expiry on medicine two, and save both medicines without MFG dates. Build OK; real-store writes remain subject to the existing connected-service access blockers.

# Multiple-medicine entry
- [x] Give every additional medicine the same packing, stock, batch/expiry, pack-size and 21 default-category choices; keep each medicine's entries independent.
- [x] All 39 regressions pass; demo saves and reopens two medicines with independent stock (7 bottles and 17 tablets), batch expiry and strip-of-15 pricing. Removing a third draft preserves the second; phone forms have no overflow, no page errors and build OK. Real-store saving remains subject to the connected-store access/update blockers below.

# Uploaded Customers toolbar UI
- [x] Match the reference toolbar: customer entry actions left, Reminder Messages and Refresh right, horizontally scrollable on narrow screens; preserve MEDIco colours and actions.
- [x] Verified all five desktop buttons align at 36px height, phone scrolling reaches right-side actions with no page overflow, download and customer/reminder dialogs work; 10 regression tests pass and build OK.

# Uploaded reminder-message update
- [x] Add read-only existing reminder messages and per-customer WhatsApp previews, preserving MEDIco customers, billing and Local/demo isolation; omit the uploaded unrestricted SQL and unused save helper.
- [x] All 27 reminder/sharing/guidance regressions pass; populated demo preview, encoded MEDIco WhatsApp handoff, Last Reminded refresh readback and phone dialog verified with no page errors or overflow; build OK.
- [ ] Verify real-store template reads and actual WhatsApp delivery; separate operational-store access and a WhatsApp session are unavailable.

# Uploaded WhatsApp sharing updates
- [x] Merge desktop/mobile HTTPS sharing and MEDIco named-tab reuse for bills, membership and loyalty cards without replacing pharmacy billing.
- [x] Add Send WhatsApp to counter pending payments after payment registration, retaining store setting, add-on and phone requirements.
- [x] All 50 sharing/payment/order/packing regressions pass; populated demo paid-bill detail opens the encoded WhatsApp Web bill link with the MEDIco tab name, no page errors and build OK.
- [ ] Verify real-store counter payment-to-share and actual WhatsApp delivery; authorized access to the separate operational store service and a WhatsApp device/session are unavailable. Staff must send the prefilled message themselves.

# Pharmacy sales and stock reports
- [x] Add Top Manufacturers/Brands revenue rankings to Analytics using its selected dates; include shares, bill counts and unassigned sales.
- [x] Add a separate Dead / Slow-Moving Stock Inventory tab with 30/60/90-day filters, current stock, last sale, manufacturer/rack search and aged never-sold medicines.
- [x] All 21 reporting tests pass; populated demo manufacturer readback, 75-day stock inclusion at 30/60 and exclusion at 90, rack search and phone layout verified without page errors; build OK. Live-store access remains unavailable as tracked below; no store data or schema changes.

# Pharmacy demo, share preview and POS search
- [x] Add information buttons to all selected POS medicine cards, including variants. Demo Cetirizine reads exact spreadsheet composition/uses/therapeutic class; unmatched Amlodipine shows missing information without inference. Action is explicitly absent from the source. Desktop/phone details, retained cart and search-focus restoration verified; 24 regressions pass. No store writes or schema changes.
- [x] Redirect plain POS typing from category/cart/action controls to medicine search; barcode and checkout inputs, dialogs, shortcuts and multi-word names remain usable. Demo browser flow passes without runtime errors; 24 keyboard/medicine/GST tests pass.
- [x] Set the exact supplied pharmacy image for static social metadata; public image returns 200. Publication and social-app cache refresh are still needed for previously shared links.
- [x] Replace demo electronics, categories, packaging variants and linked demo orders with pharmacy examples; prices and quantities are illustrative only.
- [x] Focus POS search on opening and after successful keyboard, card, variant and barcode additions; desktop and phone checks pass with no runtime errors. Dialog closing also returns focus without interrupting open reviews.

# POS medicine substitutes — approval first
- [x] Inspect existing POS search and the spreadsheet's substitute/information fields; prepare the plan for approval.
- [x] Built approved shared POS substitute search, explicit dataset links, information/comparison and pharmacist confirmation. Demo parent ₹17 and variant ₹21 sales reach receipts; phone/tablet/desktop layouts, offline cached/cold lookup, reconnect retry and category-hidden searches verified; 81 medicine/variant/GST/order/offline regression tests pass.
- [ ] Verify authenticated live-store substitute checkout; session minting is blocked because the remixed project has no registered auth users, and separate store-service access remains unavailable. No real store stock or orders were changed.

# Supplied installation icon
- [x] Replaced installation/counter icons, favicon and WhatsApp preview with the supplied MEDIco icon.

# Shared medicine-name suggestions
- [x] Medicine Name focuses first. Demo save/select readback restores manufacturer, rack, category and price while stock, MFG/expiry and batch stay empty; mobile has no overflow. Live-store readback awaits the existing connected-host field migration.
- [x] Indexed 339,246 spreadsheet medicine names in shared lazy catalogue assets; prefix suggestion selection verified without seeding store inventory.

# MEDIco pharmacy branding
- [x] Applied supplied MEDIco logo, exact teal colours, pharmacy wording and requested images; public images, admin display and demo medicine flow verified; 53 regression tests pass.

# Medicine inventory form
- [x] Add all 21 pictured default medicine categories and custom entry; rename the button, dialog and save action to Add Medicine. Six tests pass; demo Tablet save/readback, reopening without duplicate options and phone-width overflow check pass; build OK. Live connected-store writes were not exercised; no schema update required for categories.
- [x] Remove Veg/Bestseller table columns and match the medicine entry screenshot, including manufacturer/rack location and four inventory-only units. All 25 medicine/variant tests pass; desktop/phone demo add/edit reads back Generic manufacturer, A-12 and Pack, with no overflow or page errors; build OK. Historical brand/type/unit values remain untouched.
- [ ] Apply the additive medicine inventory SQL on the separate connected store service and verify live saves; this project's Cloud database does not host salezy_catalog_items.

# Store drug license
- [x] Add optional General settings field and shared license display on POS, reprints, counter receipts, digital bills and stock-out receipts; preserve Local/demo adapters. Demo General save/reopening and cash checkout receipt verified on desktop and phone; billing total remains ₹4130 with ₹630 GST.
- [ ] Apply docs/host-migrations/2026-11-12_salezy_drug_license.sql to the separate connected store service and verify live-store saving; this Cloud instance does not host salezy_stores and cannot apply that update. Do not migrate the unrelated stores table.

# Uploaded GLAMzy POS design
- [x] Remove the desktop catalog's fixed-height clipping; full bottom-row products scroll into view and the sticky cart keeps Add Order reachable. Desktop 1516×901 and phone 393×852 demo item-to-checkout checks pass; build OK. Billing logic unchanged.
- [x] Match compatible search/grid spacing, bargain input, warning colours and GST information layout; preserve SALEzy scanning, retail actions, variants, payment calculations and persistence.
- [x] Thirty GST/order regressions pass; demo item-to-checkout and phone/tablet cart/scanner checks pass without page errors or horizontal overflow. Production billing was not changed or exercised.

# Uploaded Your Details layout
- [x] Apply the uploaded full-width Store, Owner and Second Owner field grids; retain unchanged SALEzy persistence, registration helpers, federation sync and logged-in devices. Add a single outer grid track and keep settings tabs scrollable through tablet sizes to prevent clipping. Four registration tests pass; 1280/768/375px browser checks show all fields, no horizontal overflow or page errors; build OK. No saving logic or schema changes.

# Per-bill POS GST treatment
- [x] Replace POS tax enablement with a bill-only inclusive/exclusive switch, initialize from Settings and reset on completion. 32 GST/guidance tests pass; desktop/mobile/tablet checks verify both defaults and overrides, no Settings writes, and an exclusive ₹3500 cash checkout/receipt at ₹4130 with ₹630 GST. Next bill restores the Settings default; no page errors and build OK. Real-store verification remains unavailable due to existing connected-service access limitations.

# Uploaded inclusive/exclusive GST update
- [x] Merge compatible GST settings reliability and bill taxable-value corrections using SALEzy names; preserve independent POS enablement, stored totals and Local/demo isolation. Keep the existing two controls rather than the upload's removal of the enablement gate.
- [x] All 46 GST/order/guidance tests pass; demo verifies saved inclusive default, POS GST enabled readback, cash checkout at ₹3500 and receipt taxable ₹2966.10 with CGST/SGST ₹266.95 each; no page errors and build OK. Live-store verification remains blocked on the previously tracked connected-service access and SQL.

# Mobile and tablet subscription notices
- [x] Match the supplied expiry island and expiring-plan notice on mobile/tablet only; preserve desktop layout, renewal actions, subscription checks and SALEzy routing. Browser verifies 320/375/768/1024/1280px layouts with no horizontal overflow or page errors; 19 subscription regression tests pass and build OK. Demo renewal retains the existing sign-in redirect; real-store renewal was not exercised.

# Restore independent GST price treatment
- [x] Restore Settings → Modules → GST Pricing Inclusive/Exclusive independently of POS GST on/off; preserve legacy gates and scoped offline snapshots. All 18 GST/guidance tests pass; demo verifies independent save/readback and ₹3500 exclusive pricing → ₹4130 with 18% GST; no page errors and build OK.
- [ ] Apply supplied independent GST flag SQL to the separate connected store service and verify real-store saves; its table is not hosted in this Cloud instance and authenticated service access is unavailable. Existing legacy GST behavior remains available until applied.

# Demo add-on dispatch error
- [x] Prevent all demo add-on events from reaching live functions and validate dispatcher UUIDs before querying the connected service.
- [x] Eight dispatch/payment tests pass; deployed invalid UUID returns 400 rather than 500. Populated demo renders with zero live add-on requests and no page errors; build OK.

# Order-card payment mode correction
- [x] Add cash/UPI/card correction directly on admin order cards without changing bill amounts, payment status, dues or wallet debits.
- [x] All 16 payment/report tests pass; populated demo verifies UPI-to-cash save, Cash in View and Refresh readback, with no page errors and build OK.
- [ ] Verify live-store corrections: authenticated access to the separate connected store service remains unavailable; demo persistence and scoped-update tests passed.

# Uploaded POS GST module
- [x] Merge the uploaded GST Pricing switch into SALEzy POS and Settings; Off removes GST, On extracts included GST, retain scoped storage, offline reads and receipt totals.
- [x] All 32 GST/order/offline calculation tests pass; populated demo verifies switch save/reopening, GST on/off, cash checkout and receipt at ₹3500 without double-charging included GST; no page errors and build OK.
- [ ] Verify live-store persistence: authenticated access to the separate store service is unavailable. Demo Orders directory readback also remains unverified (its existing list returns no rows); payment confirmation and receipt were verified.

# Automatic WebP image uploads
- [x] Review the uploaded converter source and map SALEzy image-selection and storage paths.
- [x] Present the conversion plan and obtain approval before changing application upload behaviour.
- [x] Implement shared conversion for store/software logos, new/replacement banners, ticket attachments/replies and catalog-photo extraction. Preserve QR PNGs, scanner/face inputs, existing images, storage routing and authorization. Deployed WebP-signature validation in the asset function; invalid WebP returns 400.
- [x] All 43 conversion/selection/QR/update/scanner tests pass; Chromium/Firefox/WebKit verify genuine WebP, transparency and dimensions. Isolated browser flows verify all seven stored-image operations and catalog extraction, plus form-preserving unsupported-file retry, saved store-logo reopening and phone/tablet ticket display; latest build OK.
- [ ] Verify authenticated live uploads and catalog extraction on the separate connected service: this Cloud instance has none of the three operational image buckets, and connected-service credentials/settings are unavailable. Physical installed-device verification also remains unavailable; no production images were uploaded or replaced.

# Customer entry and bulk upload
- [x] Add Download Template (CSV), Upload Template (CSV/XLSX) and Add Customer with name/phone-only entry, validation, preview and duplicate skipping. Store contact-only rows through the existing Local/demo-aware client and merge them into the directory without creating orders or overwriting balances.
- [x] All 17 customer validation/name regression tests pass. Browser verifies the two-column download, single entry, bulk preview, duplicate skipping and Refresh readback with zero orders/revenue for new contacts and no page errors; latest build OK.
- [ ] Verify live-store customer writes and server validation/tenant policies: the operational customer table resides on the separate connected store service, whose authenticated access and schema/policies cannot be managed here. No real customer data was imported during verification.

# Subscription invoice state-based GST
- [x] Use the registered store state through the shared software invoice tax helper: West Bengal CGST/SGST 9% each, other Indian states IGST 18%; preview/print/PDF resolve the same snapshot before use. Legacy missing-state and non-Indian treatment, POS billing and signup/payment flows remain unchanged.
- [x] All 15 tax/signup/payment tests pass. Populated demo Settings > Invoice History verifies Orissa IGST 18% (359.82 on 1999) and West Bengal CGST/SGST 9% each (179.91 each), with unchanged 2358.82 total, no page errors and latest build OK.
- [ ] Verify real stores registered through both signup pages: authenticated access to the separate connected store service and the previously supplied signup-state schema update remain unavailable here.

# Store signup GST and state
- [x] Add country-managed state options to Add/Edit Country, GST/State on both signup pages, direct creation and pending-payload/finalization mappings, and saved Your Details fields. Deployed payment finalization; existing country pricing, OTP, add-on and payment routing unchanged.
- [x] All 13 signup/helper/payment regression tests pass, including paid activation with exact GST/state. Browser verifies Add/Edit Country retains pending state without plus, both pages offer only the selected country's states and clear previous selections, and isolated demo Your Details saves/reads back GST/state with no page errors; latest build OK.
- [ ] Apply supplied `2026-11-01_salezy_signup_states.sql` to the separate connected store service and verify real signup-to-store readback. Cloud read confirms these operational tables are not in this project's database; connected-service schema changes and authenticated real-store signup are unavailable here.

# All admin tab header alignment
- [x] Align persistent notification/sync controls with every marked admin page heading through measured reserved space, preserving actions and polling. Browser verified all 13 visible tabs with matching heading/status positions and no page errors; hidden modules receive the same presentation without restoring their navigation.

# Default promotion discount

# Upload loading indicator
- [x] Add a soft animated sphere-style shared loader in SALEzy colours to inventory Excel, catalog image import, store logo, ticket attachment and management image-upload busy states without changing upload logic. Browser verified inventory Excel upload, imported-item readback, empty-file cleanup and blue rendered sphere with no page errors; 16 installed-app safeguard tests pass and latest build OK. Other services' actual uploads were not exercised.

# Installed-app online updates
- [x] Add a single preview-guarded Workbox registrar checking the published worker on opening, foreground return and reconnection (30-second event deduplication, no polling). Clean installed staff apps refresh after updated worker activation; any document interaction, active POS cart, dialog or durable queue defers refresh. Existing counter metadata, Local data and messaging workers remain untouched; staff navigation is network-first with offline fallback.
- [x] All 57 update/counter/offline regression tests pass; registrar tests exercise opening, foreground, activation deferral and scoped worker cleanup. Browser confirms populated SALEzy demo loads with no page errors and zero preview workers; latest build OK.
- [ ] Verify delivery across physical installed iPhone/Android apps after publication; this turn does not publish, and real device hardware is unavailable. Existing installed versions first need to receive this release before its new checks can run.

# Current Deleted Orders upload
- [x] Merge the responsible-use notice, uploaded BISIONN logo and filtered CSV export into SALEzy's Deleted Orders view; preserve verified-session reads, reason-only deletion and retail audit details. Export only the currently authorized history (up to 500 records), without importing direct client audit reads. All 42 export/deletion/authorization/report tests pass; populated demo verifies deletion-to-audit readback, filtered CSV download and SALEzy notice. Hosted logo returns an image; local browser verification uses that hosted image because localhost lacks the asset proxy. Build OK; live-store checks remain blocked on previously tracked connected-store access/SQL.

# Direct deletion notifications and history
- [x] Auto-load pending notifications and Deleted Orders through the existing verified staff session; removed repeated history password/lock controls. All 36 authorization/deletion/report tests pass; populated demo verifies direct notifications, closed badge refresh, reason-only deletion, direct audit readback and request approval with no page errors; build OK. Live-store verification remains blocked on the connected-store SQL and authorized access below.

# Reason-only deletion and counter order controls
- [x] Replace repeated deletion passwords with 12-hour server-signed store/mode/counter tokens verified against current credentials; issue proofs at sign-in, clear admin proofs at logout, retain admin-only deletion/approval and counter request-only access. Deployed both functions; absent sign-in returns 401 and counter approval returns 403.
- [x] Show View, Delete, Bill on counter cards and remove the counter deletion decisions section. All 35 authorization/deletion/report tests pass; populated demo verifies reason-only admin deletion with audit readback and counter request submission with order retained. No page errors; build OK. Existing counter sessions must sign in again once; passwordless counters cannot authorize requests. Live-store verification still requires the earlier connected-store SQL and authorized access tracked below.

# Uploaded complete order-deletion update (second package)
- [x] Compare the complete package: existing SALEzy deletion UI, counter requests and report exclusions already cover the requested flow. Correct SQL dues fallback for zero/negative values and refund-report parity for completed/partial payments; retain password-verified transactions, Local isolation and existing retail features. Do not import unsafe client writes or public snapshot permissions.
- [x] Pass 39 financial/deletion/offline tests and isolated PostgreSQL transaction assertions for four dues cases and service-only access. Preview verifies required password, active-order removal and retained audit/item details with no page errors; build OK. Real-store transaction verification remains blocked on applying the corrected connected-store SQL and authorized access, as tracked below.

# Uploaded exact header bell and sync
- [x] Match header spacing, compact pending-request bell and badge, and the inline all-synced indicator without bypassing password access or offline queue safeguards. Preserve SALEzy theme tokens; badge begins after password unlock and refreshes while closed.
- [x] Pass 33 deletion/offline regression tests; populated preview verifies genuine inline synced state, 40px bell, password gate, pending badge/list, request review/approval and badge clearing with no page errors. Latest build OK; real-store checks still require the previously supplied deletion SQL and authorized access.

# Uploaded deletion dialog and history presentation
- [x] Merge the uploaded action-row delete button, destructive Deleted Orders tab, hidden active grid, and detailed audit display into SALEzy while retaining password verification and existing deletion safeguards; no unsafe reference helper or new SQL imported.
- [x] Pass 22 deletion/report regression tests; populated preview verifies outlined action-row delete, required password, hidden active grid, audit cards and complete detail display with no page errors. Latest build OK; live-store verification still depends on the previously supplied connected-store SQL and authorized access.

# Uploaded order-deletion update
- [x] Merge SALEzy admin deletion, counter requests, password-gated bell/history and counter decision notices through a deployed server-verified function and service-only connected-host transaction. Preserve retail/offline/reporting rules; Local data never routes to this function.
- [x] Pass 31 deletion/refund/offline tests; populated demo verifies direct deletion with retained history and counter request active until approval. Deployed function rejects counter approval (403) and missing admin password (401); latest build OK.
- [ ] Apply the supplied connected-store order-deletion SQL and verify authenticated live-store deletion, approval, dues reversal and transaction rollback. This project's migration tools cannot modify the separate shared store service; no production deletion was attempted. Admin bell/history now auto-load using verified staff sessions; the removed counter decisions section stays removed.

# Variant expiry and final draft saving
- [x] Present and obtain approval for independent variant dates and pending-draft saving.
- [x] Build optional per-variant MFG/expiry dates with explicit inheritance controls, View stock date/status display, variant-level Near Expiry entries and automatic final draft collection. Stable item keys preserve unrelated drafts when deleting an item; explicit date storage is preflighted before writes and never silently discarded. Existing expiry selling policy and plan access unchanged.
- [x] Pass 65 variant/date/persistence/plan/offline regression tests; populated demo verifies separate date save/readback, final draft saving on add and edit, multiple pending items, deletion isolation, invalid-entry preservation, exact variant expiry alerts and phone form without horizontal overflow. Latest build OK; generic local/demo rows and cached variant snapshots preserve date fields.
- [ ] Apply `docs/host-migrations/2026-10-31_salezy_variant_dates.sql` and verify real-store date save/readback: operational data uses a separate connected store service that this project's Cloud tools cannot modify or authenticate. Supplied downloadable update; no irrelevant Cloud migration was applied.

# Uploaded cash register and analytics updates
- [x] Merge deleted-order refund-only reporting and proportional final-bill item/category revenue with two-decimal displays using SALEzy names; preserve existing filters, payment logic and safeguards. Refunds owed also appear in print/Excel; deleted rows are excluded from dues and membership bill-item aggregation.
- [x] Pass 39 reporting/order/date/expense regression tests; populated demo shows sales 315.75, refund owed 120.00, Rice 105.25 + Wheat 210.50, and category revenue 315.75, with no page errors; latest build OK.
- [ ] Verify real-store retained deleted-order payment data and reporting: authenticated connected-store access is unavailable; the package assumes status=deleted retains payment fields, and no deletion/refund execution workflow was installed.

# Uploaded plan eligibility update
- [x] Merge Starter/Pro inventory variant access and Pro-only Settings/Subscription add-on purchases using SALEzy names, preserving owned add-ons and unrelated features; Local variant eligibility remains unchanged.
- [x] Pass 43 eligibility, purchase-event, ownership and variant regression tests; preview Starter variant inputs/info and Starter → Pro module Subscribe visibility with no page errors. Latest build OK; live payments and authorized real-store saving remain unverified, and trusted payment authorization was not changed by this frontend package.

# Inventory form layout
- [x] Widen Add Inventory Item into two columns, match variant barcode generation to the item field, and add variant use-case information. Preview verified two desktop columns, info opening, generated barcode, variant addition and separate controls for extra items; 16 variant tests pass and build OK. Saving rules are unchanged; real-store persistence was not exercised.

# Individual variant low-stock alerts
- [x] Add per-variant thresholds and actionable inventory alerts for low/out-of-stock sizes, colours and weights without relying on parent totals; blank inherits the inventory threshold and zero alerts only when sold out.
- [x] Pass 16 rule/persistence tests and verify creation, saved threshold readback, low/sold-out alerts and replenishment clearing alerts on desktop and a fresh phone-sized demo page; no page errors and latest build OK.
- [ ] Verify real-store variant threshold persistence and sales-driven stock: authorized connected-store access is unavailable, and the previously supplied variant schema update must be applied there.

# POS mobile camera scanner
- [x] Remove duplicate camera dialogs from repeated POS cart layouts; isolate scanner regions and serialize start/stop with retry and photo capture fallback.
- [x] Four camera lifecycle tests pass; Chromium simulated-video CODE128 decoding and photo decoding add a sample product to the POS cart at phone, tablet and desktop sizes, with one correctly placed preview, no page errors and close/reopen cleanup. Permission-denied guidance and Retry passed. Latest build OK; production camera hardware and real-store checkout were not exercised.
- [ ] Verify physical iPhone/Android cameras; actual phone hardware is unavailable in the sandbox.

# POS coupon browser
- [x] Add a shared active-store coupon browser to Admin POS and cash-counter POS, retaining typed suggestions and existing discount rules.
- [x] Verify 17 coupon/discount tests, Admin demo selection, phone-sized coupon layout without overflow and password-unlocked cash-counter selection with isolated store responses; minimum-order restrictions and inactive/default exclusions passed. Real connected-store access remains unavailable, so production checkout was not exercised.

# Attached iPhone counter fix
- [x] Add a separate manifest-free iPhone install document with shared exact-counter query validation, SALEzy branding and the existing uploaded icon served locally for Safari; retain Android installation, Admin identity and billing/offline protections.
- [x] Pass 42 counter/plan/offline tests; simulated iPhone button opens the static install document, local icon loads, Return opens the selected password gate and fresh standalone launch reaches that counter without Safari storage. Invalid Admin targets reject; no page errors; build OK. Used the PWA skill's manifest-free attachment adaptation without adding offline behavior or changing workers.
- [ ] Verify physical iPhone Home Screen installation after publication; a physical Safari device is unavailable here. Remove any old icon that saved the Admin launch address and reinstall from the new counter install page.

# Attached complete counter app
- [x] Merge separate counter installation identity, direct counter launch, responsive navigation, opening-balance editing, configured cashier defaults and business-day order filters with SALEzy prefixes and the supplied COUNTER PNG. Preserve retail, plan and offline safeguards; do not import the attachment's amount-less offline billing QR or re-enable intentionally disabled KOT behavior.
- [x] Verify 128 regression tests, missing-target launcher, password rejection/unlock, saved launch identity, hosted logo rendering, opening balance 1000 → 1500 save/readback and phone Orders navigation without overflow using isolated service responses; build OK and no runtime errors.
- [ ] Verify real-device installation and real-store billing/sync; browser installation requires actual Safari/Android devices, and the external connected-store service has no usable authenticated preview session. Cloud session minting found no auth users.
- [ ] Integrate the attachment's optional deferred-payment setting only once destination support is confirmed; SALEzy has no matching admin setting and its external store schema cannot be managed here. Existing collection behavior remains unchanged.

# Attached admin cash-counter analytics
- [x] Compare the attached admin analytics screen and parent date controls against SALEzy: the screen matches after prefix/settings-name mapping except required Pro-only guards, and the analytics/date integration already exists. No application changes needed; unrelated helper/offline files were not replaced. 28 plan and offline protection tests pass.

# Attached sync-status update
- [x] Add the uploaded header indicator, grouped bill counts, attention details, Retry/Discard and Sync now using SALEzy names while retaining store isolation and bill protection; leave existing adapters and unrelated files unchanged.
- [x] Run 58 offline, QR and entitlement regression tests; verify synced, grouped pending, offline, attention and Retry states in the demo preview. Latest build OK.
- [ ] Verify real-store uploads: an authenticated connected-store session is unavailable; isolated queue tests and preview states passed.

# Demo page import failure
- [x] Corrected stale session reload markers and added a visible failed-import retry screen. Four tests pass; browser verification shows the demo dashboard loads and an intentionally blocked module recovers through Reload page. Original hosted download failure was not reproduced locally; demo features remain unchanged.

# Attached counter share-link analytics
- [x] Compared the attached shared-link analytics: it already matches SALEzy after prefix/settings-name mapping, except SALEzy retains required Pro-only access. Analytics import, navigation and rendering already exist; no application changes needed. Supporting older files and unrelated reference-page changes were not imported; 30 protection tests pass.

# Attached offline QR update
- [x] Merge persistent per-store payment QR storage and settings integration using SALEzy names, retaining amount-specific billing QRs and current retail features; keep existing hardened offline files rather than replace them with older café copies.
- [x] Test QR regeneration, clearing, store isolation and offline rendering; 111 tests pass, preview Settings → offline POS shows the updated payee and exact ₹1,416 QR.
- [ ] Verify real-store QR backup: an authenticated connected-store session is unavailable; local generation and isolated backup tests passed.

# Attached offline update
- [x] Integrate uploaded offline cache, durable queue, local QR helpers and selective screen changes using SALEzy names without replacing newer retail features.
- [x] Test queued save/retry, parent-child ordering, sign-out/store/Local isolation, exact snapshots and retail regressions; preview offline cash receipt verified in demo.
- [ ] Verify production offline reopening and real-store synchronization: production service-worker assets and an authenticated connected-store session are unavailable in this preview.

# POS promo-code suggestions
- [x] Add active-code prefix suggestions after two letters to shared POS; 14 tests pass and demo dropdown selection applies the discount. Real-store verification remains unavailable without an authenticated connected-store session.

# Promo-code discount type
- [x] Add amount/percentage selection to promo-code creation and correct saved-code and checkout labels; nine tests pass, both types saved in demo and ₹500 code applied with correct checkout total. Real-store verification requires an authenticated connected-store session.

# POS customer name suggestions
- [x] Show all saved names starting with two typed letters in the shared store POS and cash-counter checkout, including name-only customers; nine tests pass and demo dropdown mouse/keyboard selection verified. Real-store verification remains unavailable without an authenticated connected-store session.

# Signup payment-link repair
- [x] Route pending payment creation, checkout and finalization to the shared store backend; deploy all three functions, pass 12 tests and verify deployed checkout lookup returns 404 rather than a missing-table error.
- [ ] Verify a real signup payment email reaches the inbox: fresh verified signup submission and recipient delivery confirmation are required; link creation/email dispatch were exercised with isolated provider responses only.

# SALEzy email branding
- [x] Replace the Bisionn footer image with the user-uploaded original PNG across all emails; deployed senders and verified 13 deployed previews plus both standalone footers with the exact image loaded.
- [x] Restore visible pastel/dark Bisionn footers across app, auth and OTP emails; all seven deployed app previews and verification render with loaded logos.
- [x] Replace retired queue sending, await both store emails, derive creation email data from persisted records and deduplicate retries; nine tests pass, invalid/unauthorized deployed requests rejected. Real payment-to-inbox delivery was not exercised.
- [x] Correct verification and other email brand accents and broken logos; deploy five affected send/preview functions. Seven deployed app previews render, account verification preview responds, and SALEzy logos and blue OTP rendering verified. Inbox rendering was not tested.

# Signup add-on selection
- [x] Disable and clear add-ons on Starter/free-trial and Local plans on both signup pages; 25 tests pass, both page transitions and charge removal verified with isolated email verification.

# Subscription feature enforcement
- [x] Match frontend Local, Starter and Pro access to the homepage feature comparison.
- [x] Guard counter creation and direct counter URLs, Pro reports, store switching and Local staff-link exclusions.
- [x] Verify 14 plan-rule tests and isolated Pro → Starter → Local dashboard transitions; latest build OK.
- [ ] Enforce plan restrictions at the connected store service: its schema/policies cannot be changed through this project's Cloud migration tools; direct table operations remain unprotected by these frontend checks.
- [ ] Verify signed-in real-store tier changes: no authenticated browser session for the external connected store service is available.

- [x] Add per-store enabled, amount/percentage and value controls in Promotions.
- [x] Apply and retain default discounts on new orders and existing receipt/order displays.
- [x] Verify calculations (27 tests), preview saving, both discount types and completed-order receipt. Existing promotion storage needs no migration.
- [ ] Verify a real store checkout: external shared-backend authenticated session is unavailable; demo checkout verified.

# Assistant and Help & Info module guidance
- [x] Add purpose, setup, usage, benefits and limitations for all seven requested settings.
- [x] Verify assistant topic matching (8 tests) and all seven Help & Info guides and assistant answers in preview.

# Raw Materials expenses
- [x] Add read-only Raw Materials sub-tab, totals, breakdowns, charts and export using salezy_expenses.
- [x] Verify spend separation and payment statuses (6 tests); verify populated demo row, GST split, three breakdowns and Raw Materials-only Excel export. Build OK.
- [ ] Verify incoming XPNDly rows in a real store: authenticated access to the external shared backend is unavailable; no schema changes were made.
# Medicine batches and pack sizes
- [x] Batch-level expiry with first-expiry-first-out selling and 90-day batch alerts on the Near Expiry tab; extra pack sizes (e.g. Strip of 15) sold from the same tablet stock in POS. Demo alert and POS Strip of 15 (₹45) verified; 18 tests pass.
- [ ] Apply docs/host-migrations/2026-11-13_salezy_medicine_batches_pack_sizes.sql on the connected store service so live stores can save batches/pack sizes and deduct batches on sale.

# Uploaded membership minimum update
- [x] Merge optional tier minimums, password-verified Cloud saving, shared POS/customer discount eligibility, membership card and help into MEDIco without replacing pharmacy features. Cloud minimum table/RPC applied; Local/demo routing retained.
- [x] Minimum and saving regressions pass; demo Gold minimum of 500 saves and reads back after reopening Promotions, with no page errors and build OK.
- [ ] Verify real-store saving and checkout: authorized access to the separate operational store service is unavailable; demo readback and isolated routing/rule tests cover the update.
