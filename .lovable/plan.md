# Inventory with Variants (Size, Colour, Brand, Weight)

## How the industry does it
Retail software like Zoho Inventory, Vyapar, Marg, Shopify POS and Lightspeed all use the same model:

- **Parent product**: what the shop thinks of as one product, such as "Cotton Round-Neck T-Shirt" or "Haldiram Bhujia". It holds the name, category, brand, HSN, GST % and photo.
- **Options**: up to 3 per product, such as Size (S, M, L, XL), Colour (Red, Black) or Weight (200 g, 400 g, 1 kg).
- **Variants (SKUs)**: every option combination becomes its own sellable row with its own **stock, price/MRP, cost, barcode, SKU and low-stock level**. For example, "T-Shirt / L / Black" has 7 left and "Bhujia / 400 g" has 12 left.

Stock is always tracked on each variant. The parent's total is the sum of its variants.

## What the shop owner will see

### 1. Adding an item (Add Inventory Item window)
- A new **"This item has variants"** switch on the Basics tab. When it is off, everything works exactly as it does today.
- When it is on, a **Variants** section appears:
  - Ready-made presets you can tap: **Clothing sizes** (XS–XXL), **Shoe sizes** (6–11), **Weight** (100 g, 200 g, 500 g, 1 kg), **Volume** (250 ml, 500 ml, 1 L) and **Colour**. You can also add your own option.
  - You add values as chips (L, M, Red, Black…), up to 3 options per item.
  - The app builds every combination automatically in a grid: Variant | Stock | Price | Cost | Barcode | SKU | Low-stock level.
  - **"Apply to all"** buttons fill price or stock for every row at once. The magic-wand button creates barcodes. You can delete any combination you don't stock.
- A **Brand** field is added to the item. Brand belongs to the product, not the variant, so you can filter by it.

### 2. Inventory list
- Items with variants show a small "4 variants" tag and their **total stock**. Tap to expand and see each size, colour or weight with its own stock.
- Low-stock, out-of-stock and near-expiry checks work **per variant**, for example "T-Shirt L/Black: 1 left".
- New **filters**: Brand, Size, Colour. This answers your client's question "which sizes and colours are left?" straight away.
- A **Stock Matrix view** for clothing: rows are colours, columns are sizes, and each cell shows the quantity left. This is the standard garment-shop screen.
- Stock adjustment and restock work per variant.

### 3. POS billing (Admin POS and cash counter)
- **Scanning a variant's barcode** adds that exact size or colour straight to the cart, with no pop-up.
- Tapping a product that has variants opens a quick picker (chips for Size and Colour) that shows stock and greys out sold-out options.
- The cart and bill show "Bhujia – 400 g" or "T-Shirt – L / Black".
- Sales take stock away from **that variant**. Returns put stock back on that variant.

### 4. Extras
- Barcode label printing for each variant, with the size or colour printed on the label.
- The Excel template and import get a variant format: one row per variant, grouped by product name.
- Analytics show best-selling sizes and colours.
- Offline mode stores and syncs variant stock just like it does items today.

## Plan access
Variants become a **Pro** feature, matching your other advanced inventory features. Starter and Local keep simple items. Tell me if you want it on Starter as well.

## Technical details
- The current `salezy_item_variants` table only has name and price. Extend it additively, with no breaking changes:
  `option_values jsonb` (e.g. {"Size":"L","Colour":"Black"}), `stock int null`, `cost_price numeric`, `mrp numeric`, `barcode text`, `sku text`, `low_stock_threshold int`, `batch_no`, `mfg_date`, `expiry_date`, plus a unique index on (store_id, barcode).
- `salezy_menu_items`: add `brand text`, `has_variants bool default false`, `variant_options jsonb` (option names plus values, kept in order).
- `salezy_order_items`: add nullable `variant_id` and `variant_label` so bills and returns keep a snapshot of the variant.
- Stock trigger: when `variant_id` is set, take stock from the variant. Otherwise keep the current item behaviour. The parent stock becomes the sum of its variants. Returns restore the variant.
- Barcode lookup checks variant barcodes first, then item barcodes.
- A shared helper `src/lib/variants.ts` handles combinations, labels and stock totals, with tests. Offline mirror, demo and Local adapters gain the new fields.
- Existing items and the variants already used for café menus keep working, because all new columns are optional.

## What you will need to do after the build
1. **Run one database update on your shared store backend.** Your inventory lives there, not in this project's own backend. I'll give you the exact SQL file and you run it once (it only adds fields and is safe for live data). The feature can't save variants until this is done.
2. **Apply the same SQL to your other connected softwares** if they share these tables, so their apps don't miss the new fields.
3. **Publish** the app after the build.
4. **Optional:** convert existing products that come in sizes into variant items (edit item → turn on variants), or re-import them using the new Excel template.
5. Print fresh barcode labels for each variant, so scanning picks the right size or weight.
