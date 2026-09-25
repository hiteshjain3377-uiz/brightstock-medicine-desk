-- SALEzy: Unique Items tab (barcode / SKU / HSN / tax fields on catalog items)
-- Safe to run more than once. Run in the shared project's SQL Editor.
ALTER TABLE public.salezy_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS tax_mode text,
  ADD COLUMN IF NOT EXISTS gst_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE INDEX IF NOT EXISTS salezy_catalog_items_barcode_idx ON public.salezy_catalog_items (store_id, barcode);
CREATE INDEX IF NOT EXISTS salezy_catalog_items_sku_idx ON public.salezy_catalog_items (store_id, sku);

-- Live refresh of the Unique Items list
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.salezy_catalog_items;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';
