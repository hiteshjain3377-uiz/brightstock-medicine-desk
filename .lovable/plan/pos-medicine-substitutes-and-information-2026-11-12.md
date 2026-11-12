# POS medicine substitutes and information

## What you will get
When a searched medicine is unavailable in your pharmacy, POS will identify that medicine in your spreadsheet and show **only its spreadsheet-listed substitutes that are available in the current store**. Each suggestion will have an information icon and an explicit action to add the selected stock item to the bill.

This will work in Admin POS and cash-counter POS, using MEDIco colours on mobile, tablet and desktop. Existing medicine-name suggestions and repeat-entry autofill in Add Medicine will remain unchanged.

## 1. Use the full spreadsheet as a shared reference
- Make the reference available to existing and newly created stores automatically, without uploading it separately for each store.
- Extend the current name-only reference to include medicine name, prescription-required status, composition, all four listed substitutes, three uses, three side effects, chemical class and therapeutic class.
- Do not add these medicines to anyone's inventory. Prices, stock, manufacturer, rack and batch details always come from that store's own saved inventory.
- Keep the source filename and dataset version with the reference. Display spreadsheet facts, not AI-generated medical advice.

**Data check:** The uploaded workbook contains 339,246 medicine rows; 214,069 have at least one listed substitute. Composition is blank in 163,863 rows, and some filled compositions appear incomplete. Missing information will say “Not provided in dataset”; incomplete text will not be repaired or presented as verified clinical information. Blank prescription status means unknown, not “no prescription needed.”

## 2. Search behaviour
1. Keep ordinary inventory search as it is. An available matching medicine remains the normal result; do not distract with substitute suggestions.
2. When there is no available inventory match, use typed letters to offer matching **reference medicine names**. These names are not sale products.
3. If the typed name exactly identifies one reference medicine, resolve it automatically. For partial or ambiguous searches, require selection of the intended medicine before showing its substitutes. For example, typing “para” must not silently choose a strength or formulation.
4. Check the medicine across the store, independently of the selected category. A category-hidden medicine must not be described as missing; offer to show its normal result.
5. Distinguish “Not in your inventory” from “In your inventory, but unavailable/out of stock.” Both can show available listed substitutes, with the correct explanation.
6. After resolving the original, intersect its four listed substitutes with the active store's inventory. Do not show medicines sold only in another store.

**Matching:** Ignore casing and repeated/outer whitespace only. Preserve strength, units, formulation and release suffixes. No fuzzy clinical matching, shared-composition inference, reverse relationships or substitutes-of-substitutes. Custom inventory names that do not match a listed name will not be guessed.

## 3. What POS will show
Below the existing search/category area, use an unframed section:

```text
Requested medicine: [selected full name]                 [info]
Not in your inventory / Currently unavailable

Dataset-listed substitutes available in your inventory
[Medicine name and formulation]                         [info]
[Store price]   [Stock left]   [Manufacturer]   [Rack]
[Choose stocked variant, if applicable]        [Review & add]
```

- Reuse familiar POS item styling and stock/variant selection, without changing the cart layout.
- Show the requested medicine's information even if no substitute is stocked.
- Separate loading, no reference match, no substitutes listed, no stocked substitutes and reference-unavailable states. Provide Retry for failed reference requests; do not show a false “no substitutes” result.
- Long medicine names wrap cleanly. Touch-friendly information icons, keyboard selection and clear focus states work on all screen sizes.

## 4. Information and pharmacist review
The information icon opens a read-only panel with:
- Full medicine name and prescription status: Required / Not required according to dataset / Unknown.
- Composition exactly as provided, listed uses, side effects, chemical class and therapeutic class.
- Dataset-listed substitute names, clearly distinguishing stocked from unstocked medicines.
- Separate store details where applicable: saved price, available stock, manufacturer, rack and relevant batch/expiry details.
- A comparison view for the original and selected substitute, using **each medicine's own record**. Never copy the original's uses, composition or prescription status into a substitute with missing details.
- A visible notice: **“Dataset-listed alternative, not a verified equivalent. Pharmacist must verify ingredients, strength, dosage form, release type, prescription requirements and patient suitability before dispensing.”**

“Review & add” opens the comparison and requires explicit pharmacist-confirmation acknowledgement before adding the selected inventory medicine. Opening information or selecting a reference name never changes the cart. This acknowledgement is not a credential check or proof of clinical suitability.

The bill uses the actual substitute's saved name, ID, price and tax treatment—not the unavailable original. No automatic replacement, dose advice, prescribing, therapeutic-equivalence guarantee or patient-data collection is included.

## 5. Stock and selling safeguards
- Suggest only available, stock-tracked inventory entries with positive remaining quantity. Untracked/unlimited catalog entries will not be labelled “in stock” substitutes.
- For medicines with variants, require a stocked available variant and use its actual price/stock. Never add the parent as a way around sold-out variants.
- Account for quantities already in the cart; recheck availability when adding and retain the existing checkout validation.
- Do not offer a batch/variant with a known expired date as an available substitute. Missing dates remain unknown; do not label them verified safe.
- Keep expiry restrictions here scoped to this new substitute flow; do not silently change the store's general expiry policy or all ordinary sales.
- If shared cart add/quantity controls need parent/variant stock enforcement for this flow, make the narrowly required guard consistent for their existing callers and cover it with regression tests. No unrelated POS redesign or inventory changes.

## 6. Speed, Local/demo and offline behaviour
- Keep the large reference outside the initial POS download. Use versioned, lazy-loaded indexed assets and bounded result lists; cancel stale searches when the query/store changes.
- Persist successfully loaded reference portions for repeat use and offline reopening, with version checks online. Do not automatically download the entire clinical dataset.
- Offline, use only previously cached reference details and the current store's existing offline stock snapshot. Label stock as cached; if required reference portions are missing, show that substitute lookup needs internet rather than guessing. Ordinary offline billing remains available under its existing safeguards.
- Preserve Local-store isolation, demo isolation, existing plans and current staff access. No paid add-on or new entitlement is introduced.

## 7. Technical implementation
- Extract and validate the 15 spreadsheet fields into name-indexed, versioned detail shards and explicit directed substitute relationships. Audit missing fields, duplicate identities, unresolved links and malformed rows; preserve conflicting records for review rather than silently merging clinical facts.
- Add a dedicated reference loader and pure matching/stock-eligibility helpers alongside the existing medicine-name helper. Reuse the existing name index; do not replace store-owned autofill with clinical data.
- Add focused substitute-results and information/review components to the shared `POSBilling` used by Admin and cash counters. Keep all inventory queries on the existing store-scoped Local/demo-aware adapter.
- Keep caching bounded and versioned; clinical reference assets are shared, but stock and store details remain scoped and never enter a shared reference cache.
- No new operational database tables or migration are expected for this feature. Do not modify payment calculations, receipt totals, inventory creation, permissions or historical bills.

## 8. Verification before completion
Add and run concrete tests for:
- Only explicit listed relationships appear; no fuzzy/reverse/transitive substitutions.
- Prefix selection distinguishes strengths/forms; casing/whitespace matching retains meaningful name differences.
- Missing originals versus sold-out originals versus category-hidden matches.
- No cross-store data, disabled items, untracked rows, exhausted cart quantities or sold-out variants in suggestions.
- Known expired variants/batches excluded; missing clinical fields stay unknown; each comparison uses its own record.
- Information-only actions leave the cart untouched; adding requires confirmation and bills the actual stocked substitute.
- Failed loads/retry, stale query/store responses, Local/demo isolation and cached versus cold offline lookup.

Verify the full search → original selection → stocked substitute → information/comparison → confirmation → variant selection → cart → checkout/receipt flow with controlled dataset-linked stock. Check phone, tablet and desktop layouts, normal inventory search, barcode scanning, GST and checkout regressions. Attempt an authorized real-store flow if available; clearly report any real-store access blocker rather than claiming demo verification proves production.

## After the build
- No new-store setup or separate spreadsheet upload should be needed.
- Inventory medicine names must match the reference's full name, including strength/form; Add Medicine's existing suggestions help maintain that match.
- Your existing manufacturer/rack/variant-date updates on the separate store service remain prerequisites for those fields where not yet applied; this feature does not apply or replace them.
- Publish the approved update after verification so installed devices receive it. Uncached substitute details need an internet connection on first lookup.
- The pharmacy remains responsible for checking the dataset's source, accuracy and currency, and for pharmacist review before dispensing.

## Approval scope
Approval covers the shared full reference, unavailable-medicine fallback (including out-of-stock originals), in-stock listed substitutes, information/comparison panel, explicit pharmacist review, narrowly necessary stock guards, cached lookup and verification above. No implementation will start until you approve.