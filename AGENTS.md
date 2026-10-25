# Architecture rules
- Recover lazy-route fetch failures through the shared route loader with a bounded reload window and a visible retry boundary; successful imports clear stale retry markers to prevent permanent blank screens.
- Share active promo-code prefix filtering through the promo-code suggestions helper in the shared POS so store and cash-counter suggestions follow the same eligibility rules.
- Share saved-customer name parsing and prefix matching through the customer-name helper used by the shared POS checkout so store and staff suggestions stay consistent.
- Keep signup pending-payment rows on the shared host client in creation, checkout and finalization; local Cloud remains the endpoint for managed email and function calls.
- Keep Cloud auth email dispatch in the scaffolded createAuthEmailHandler; customize templates without replacing managed verification, sending, or retries.
- Send store-creation emails through the managed send helper with event-derived idempotency keys, await both independent sends, and derive browser-triggered recipients and credentials from persisted store/subscription records.
- Use the shared signup add-on eligibility helper for selection controls, clearing selections, and derived charge/payload lists on both signup pages so restricted selections never enter checkout.
- Resolve frontend plan entitlements from active subscription rows and shared feature lists, refreshing on changes and failing closed; these guards are not a security boundary, so connected-service policies must enforce the same rules independently.
- Keep requested settings-module guidance in a shared knowledge source consumed by the assistant and Help & Info so setup instructions and limitations stay consistent.
- Store the default promotion as a reserved per-store row in `salezy_promo_codes`; use existing promotion fields so no new schema or unrelated store settings are required.
- Calculate default promotions through `src/lib/default-promotion.ts` and snapshot their type/value in the order's promotion label; order edits and reprints must preserve the original configuration.
- Classify expense spend through `src/lib/expense-spend.ts`; expense reporting stays read-only to prevent purchases from mutating inventory or POS.
- Keep cloud offline cache and durable UUID write queues in the SALEzy offline namespace; Local-plan operations stay on the existing per-store adapter so reconnect cannot upload Local data.
- Drain offline queues only for the mounted authorized staff store, with parent-before-child retries and exact scoped snapshots; this prevents cross-store replay and stale-day substitution.
- Render sync status in staff headers using active-store grouped action counts; never expose another store's queue or allow financial bills/lines to be discarded, so status controls preserve offline accounting safeguards.

- Cache only the staff app shell for offline reopening; public customer deep links remain network-only to prevent stale invoice and loyalty pages.
- Offline checkout excludes live wallet, dues and membership/stamp operations; this avoids reporting a financial ledger update that never reached the store service.
- Persist static UPI PNGs per store and payee through the shared QR cache, backing up only after a successful settings save through the Cloud asset function; billing QRs remain locally generated with the exact amount to prevent stale-payee and payment-amount regressions.
