# Variant-wise expiry and reliable variant saving

## 1. Separate dates for each variant
- Keep the existing item fields and broad, two-column form unchanged.
- Add **Use item dates** to each optional variant section, including every item created through **Add another item**.
- With it enabled, the variant follows the item's MFG and expiry dates, preserving existing behavior.
- With it disabled, show optional **Variant MFG Date** and **Variant Expiry Date**. Each variant can then have independent dates; blank means no date, not an unwanted inherited expiry.
- Make these controls available for both newly entered variants and saved variants when editing an item.
- Update the variants info box using generic examples: Rice 1kg and Rice 5kg can have different expiry dates.

Example: Rice has an item expiry of 31 December. Its 1kg variant can expire on 15 November while its 5kg variant expires on 20 January. Changing the item expiry must not change these separately entered dates.

## 2. Show variant-wise expiry
- Extend **View stock** to show each variant's effective MFG date, expiry date and expiry status alongside its remaining stock.
- Extend the existing **Near Expiry** tab to list the specific item and variant, that variant's stock, its expiry date and its status, using the existing alert-day setting.
- For items with variants, assess their individual dates rather than showing the whole parent item as expired when only one variant is affected. Items without variants continue working as now.
- Provide an Edit action for correcting the affected variant's dates. Do not attach the current whole-item Stock Out action to a variant alert, because it would remove stock from the wrong scope.
- Preserve today's billing policy: expiry alerts do not automatically block sales or remove stock. Variant-level stock-out, batch tracking and automatic expiry-based sale blocking are not part of this change.

## 3. Save the last variant without requiring plus
The current plus button moves the filled fields into the variant list; **Add Item** currently saves only that list. That is why the last unconfirmed variant disappears.

- Keep **+** as an optional way to finish a variant and enter another.
- On **Add Item** or **Save Changes**, collect the last filled variant fields for every item before validation and saving, even when + was not clicked.
- Reuse the same validation for + and final submission. Preserve current price fallback, stock defaults, low-stock thresholds and barcode generation.
- Ignore completely empty variant fields. If some details are entered but required information is missing or invalid, identify the item/variant and keep the form open without silently losing anything.
- Check duplicate variant names and barcodes across confirmed and pending variants before any item is saved. Already-added variants must not be added twice.
- Keep pending variants attached to their own items when another item is deleted; deleting one item must not clear the drafts for unrelated items.

## 4. Existing safeguards
- Variants remain optional and available on Starter and Pro; Local access is unchanged.
- Preserve independent variant prices, barcodes, stock, low-stock alerts and parent stock totals.
- Existing variants default to using item dates; existing inventory does not need to be re-entered.
- Do not report variant dates as saved if the connected store cannot actually store them.

## Technical implementation
- Extend the shared variant model and persistence with nullable `manufacture_date`, `expiry_date` and a defaulted `use_item_dates` flag. Use shared helpers for date resolution, date validation and pending-draft collection.
- Validate real calendar dates and reject expiry earlier than the applicable MFG date, while allowing either date to be omitted.
- Add the date fields to the actual SALEzy store service and its installation/update SQL. Inventory currently uses a separate connected store service: changing this project's Lovable Cloud alone would not update that service. Confirm the destination during implementation; if it cannot be updated here, supply the exact additive update and clearly identify this dependency.
- Preserve saved values through demo/local adapters and authorized-store offline caches where those paths already support variants; do not expand Local-plan eligibility or add new offline editing behavior.
- Use stable item identities for pending drafts, and build the complete submission snapshot before starting writes rather than depending on an asynchronous state update.

## Verification after approval
- Tests: independent dates, item-date inheritance, explicitly undated variants, existing-row compatibility, invalid/date-order rejection and variant-specific near-expiry results.
- Tests: one variant without +, a confirmed variant plus a final draft, multiple items with pending variants, editing, empty drafts, invalid drafts, duplicate barcodes/names and deleting an unrelated item.
- Preview: add Rice with two variants and different dates, leave the final variant unconfirmed, save, reopen and verify both variants, their stock totals and their dates; check View stock and Near Expiry.
- Check desktop and phone layouts and existing variant/plan regressions. Report real-store persistence as verified only after successful save/readback on that service.

## What you will need to do afterward
- If the connected store service cannot be updated directly here, apply the supplied date-storage update there before using separate dates in production.
- Publish the approved changes when ready.
- Existing items remain intact. Edit only the variants that need their own dates and disable **Use item dates** for those variants.

**Approval covers both changes together. No application changes will be made before approval.**