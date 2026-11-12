# MEDIco POS medicine substitutes

The shared POS now resolves an unavailable medicine from the supplied spreadsheet and offers only explicitly listed substitutes stocked in the active store. Partial searches require a specific reference name; normal inventory results take precedence, and category-hidden results offer Show all categories.

## Deployment and pharmacy setup
- Publish the app update. No new database migration or store-by-store reference upload is required.
- Save full inventory medicine names using Add Medicine suggestions, including strength and formulation. Name matching ignores only case and whitespace; custom aliases are not inferred.
- Maintain actual tracked stock and variant availability. Substitute suggestions exclude unlimited/untracked catalog rows, exhausted quantities and known expired batches/variants.
- Apply previously supplied manufacturer/rack and variant-date host updates where those fields are not yet supported. This release does not migrate the separate store service.
- First-time uncached lookups need internet. Successfully loaded immutable reference portions persist locally, bounded to 24 cache entries; offline stock is labelled cached. Ordinary billing does not depend on reference availability.
- Pharmacists must verify substitution suitability. The review acknowledgement is not clinical verification or a credential check.

## Source and limitations
Source: `merged_medicines_all.csv-2.xlsx`, SHA256 prefix/version `e0d2f334c62d5958`.
The audit in `medicine-reference-audit.json` records 339,246 rows, 163,863 missing compositions, 214,069 rows with substitutes, zero conflicting identities, and 2,676 distinct listed substitute names without their own dataset record. Missing own records remain unknown; original information is never copied to substitute records.

Dataset data is not independently medically verified. Composition strings can be incomplete. This release does not infer ingredients, doses, reverse/transitive substitutes or therapeutic equivalence. The pharmacy must review source quality and arrange current, authoritative reference updates.

## Maintenance
`scripts/build-medicine-reference.py <xlsx> <temporary-output>` extracts all 15 fields into 64 hash-indexed JSON shards plus an audit. Upload generated shards using the project asset flow and update `src/assets/medicine-reference/manifest.json` with a new immutable version and URL map. The loader removes older reference caches, while never touching staff offline billing queues or store data.

Inventory data remains in the existing store-scoped Local/demo-aware adapter. Information lookup does not create medicines or alter stock. Cart and receipts use the actual selected inventory medicine and variant, with existing GST and checkout rules.