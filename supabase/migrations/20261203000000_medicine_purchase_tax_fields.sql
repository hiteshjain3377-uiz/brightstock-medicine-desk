-- Add Medicine: purchase cost, purchase unit, tax mode and product codes.
-- Every column is nullable so existing medicines keep working unchanged.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS cost_price numeric(12, 2),
  ADD COLUMN IF NOT EXISTS purchase_unit text,
  ADD COLUMN IF NOT EXISTS tax_mode text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS gst_rate numeric(6, 2);
