# Pack & Loose Medicine Stock — Plan

## The idea in one line
Every medicine is counted in its **smallest sellable unit** (tablet, bottle, tube…), and the store also remembers **how many of those make one pack** (strip, box, carton). You add stock in boxes or strips; the POS can sell a full strip or just a few tablets, and stock always stays exact.

Example: Paracetamol 500mg — 1 Strip = 10 Tablets, 10 Strips per Box. Add "2 Boxes" → 200 tablets in stock. Sell 1 strip + 4 loose tablets → 186 left, shown as "18 Strips + 6 Tablets".

## Phase 1 — Add / Edit Medicine form (from your reference prompt)
Replaces the single "Unit" dropdown and plain "Stock" box with:
1. **Base Unit** — Tablet, Capsule, Bottle, Vial, Ampoule, Tube, Sachet, Piece, Pair, Roll, Inhaler, Patch, Suppository, Jar, Bag, Others.
2. **Pack Unit** — Strip, Packet, Box, Carton, Bottle, Pack, Others.
3. **Units per Pack** — labelled live, e.g. "Tablets per Strip".
4. **Packs per Box** (optional, shown for Strip/Packet).
5. **Content Size** (optional) — e.g. 100 ml, 30 gm.
6. **Allow loose sale** switch — "Sell part of a pack, e.g. 4 tablets from a strip."
7. **Add stock as** — Boxes / Strips (packs) / Loose units + quantity; converted to units on save.
8. **MRP per Strip (₹)** — price is for one pack; per-tablet price is always worked out, never stored rounded.
9. **Live preview card**: "8 Strips = 80 Tablets in stock. ₹30.00 per Strip, ₹3.00 per Tablet."

**Category auto-fill** (all editable; asks "Apply new category defaults?" if you'd already changed them):
- Tablet / Capsule → Strip of 10, loose ON
- Patch → Packet of 5, loose ON · Suppository → Strip of 5, loose OFF
- Syrup, Suspension, Solution, Emulsion, Lotion → Bottle in Carton, ml
- Drop, Spray → Bottle in Box, ml · Cream, Ointment, Gel → Tube in Box, gm
- Injection → Vial (or Ampoule), Box of 10, loose ON, ml
- Infusion → Bottle (or Bag) · Inhaler → Inhaler in Box
- Powder, Granules → Sachet, Box of 10, loose ON, gm
- Other / None / your own categories → Piece in Box, you choose

**Checks**: whole numbers only, units per pack ≥ 1, expiry after MFG (warning if expiring within 90 days), hint when loose is ON but pack size is 1, confirmation when changing pack size on a medicine that already has stock (total tablets kept the same).

Manufacturer, Rack, HSN, SKU, Tax, Batch, MFG/Expiry and Variants stay. Variants remain for genuinely different packs (strip of 10 vs strip of 15), each with its own pack size, MRP and stock.

## Phase 2 — Inventory list
- Stock shown as "7 Strips + 6 Tablets" (loose ON) or "12 Bottles"; hover shows total units.
- Low-stock alerts and Near Expiry keep working in units.

## Phase 3 — Selling loose at the POS (needed for your goal)
- Medicines with loose sale ON get a **Strip / Tablet toggle** on the cart line; quantity steps in the chosen unit.
- Price: full pack = MRP; loose = MRP ÷ units per pack × quantity (2-decimal display).
- Stock deducts in units (1 strip = 10 tablets). Receipts read "1 Strip" or "4 Tablets".
- Loose OFF medicines sell by pack exactly as today. Old bills, returns and reports unchanged.

## Phase 4 — Demo store
Paracetamol, Cetirizine, a syrup and a cream get the new pack details so you can try everything immediately.

## What stays the same
Existing medicines look and behave exactly as now (treated as "1 unit per pack, loose OFF") until you edit them. No old bill, total or report changes.

## Technical details
- New optional columns on catalog items and variants: base_unit, pack_unit, units_per_pack (default 1), packs_per_box, content_size_value/unit, allow_loose_sale (default false). Existing `stock` keeps meaning base units (backfilled = current stock, units_per_pack 1, so nothing changes). MRP stays in `price` as per-pack price.
- Order lines record sold unit (pack/loose) + units deducted so stock triggers deduct base units; loose price is derived at checkout.
- Pure helper `src/lib/medicine-packaging.ts` (presets, conversions, display text, pricing) with unit tests.
- Additive host migration in docs/host-migrations for connected stores; saves on stores awaiting it keep working without the new fields (same pattern as Manufacturer/Rack). Local/demo adapters updated.
