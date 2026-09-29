-- SALEzy: Add Item dialog (Unit + decimal stock on catalog items). Safe to re-run.
ALTER TABLE public.salezy_catalog_items ADD COLUMN IF NOT EXISTS purchase_unit text;
ALTER TABLE public.salezy_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='salezy_catalog_items' AND column_name='stock'
    AND data_type IN ('integer','bigint','smallint')) THEN
    ALTER TABLE public.salezy_catalog_items ALTER COLUMN stock TYPE numeric(14,3) USING stock::numeric;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
