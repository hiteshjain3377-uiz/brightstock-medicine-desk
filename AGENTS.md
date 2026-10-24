# Architecture rules
- Keep signup pending-payment rows on the shared host client in creation, checkout and finalization; local Cloud remains the endpoint for managed email and function calls.
- Keep Cloud auth email dispatch in the scaffolded createAuthEmailHandler; customize templates without replacing managed verification, sending, or retries.
- Send store-creation emails through the managed send helper with event-derived idempotency keys, await both independent sends, and derive browser-triggered recipients and credentials from persisted store/subscription records.
- Use the shared signup add-on eligibility helper for selection controls, clearing selections, and derived charge/payload lists on both signup pages so restricted selections never enter checkout.
- Resolve frontend plan entitlements from active subscription rows and shared feature lists, refreshing on changes and failing closed; these guards are not a security boundary, so connected-service policies must enforce the same rules independently.
- Keep requested settings-module guidance in a shared knowledge source consumed by the assistant and Help & Info so setup instructions and limitations stay consistent.
- Store the default promotion as a reserved per-store row in `salezy_promo_codes`; use existing promotion fields so no new schema or unrelated store settings are required.
- Calculate default promotions through `src/lib/default-promotion.ts` and snapshot their type/value in the order's promotion label; order edits and reprints must preserve the original configuration.
- Classify expense spend through `src/lib/expense-spend.ts`; expense reporting stays read-only to prevent purchases from mutating inventory or POS.