-- Additive update for the connected MEDIco operational host. No stock or bill data is changed.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS minimum_stock numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS minimum_stock_unit text DEFAULT 'pack';
COMMENT ON COLUMN public.medico_catalog_items.minimum_stock IS 'Optional whole non-negative minimum; NULL uses the inventory default.';
COMMENT ON COLUMN public.medico_catalog_items.minimum_stock_unit IS 'Minimum quantity unit: loose (base units), pack, or box. Converted using this medicine packing.';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.medico_catalog_items'::regclass AND conname = 'medico_minimum_stock_valid') THEN
    ALTER TABLE public.medico_catalog_items ADD CONSTRAINT medico_minimum_stock_valid
      CHECK (minimum_stock IS NULL OR (minimum_stock >= 0 AND minimum_stock = trunc(minimum_stock)));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.medico_catalog_items'::regclass AND conname = 'medico_minimum_stock_unit_valid') THEN
    ALTER TABLE public.medico_catalog_items ADD CONSTRAINT medico_minimum_stock_unit_valid
      CHECK (minimum_stock_unit IN ('loose', 'pack', 'box'));
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';