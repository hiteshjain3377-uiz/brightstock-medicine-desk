-- MEDIco: strip/pack and loose medicine selling. Idempotent, additive.
-- Stock stays in whole BASE units (tablets, bottles...). Existing rows behave exactly as before
-- (units_per_pack = 1, loose sale off).
ALTER TABLE public.salezy_catalog_items
  ADD COLUMN IF NOT EXISTS base_unit text,
  ADD COLUMN IF NOT EXISTS pack_unit text,
  ADD COLUMN IF NOT EXISTS units_per_pack integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS packs_per_box integer,
  ADD COLUMN IF NOT EXISTS content_size_value numeric,
  ADD COLUMN IF NOT EXISTS content_size_unit text,
  ADD COLUMN IF NOT EXISTS allow_loose_sale boolean NOT NULL DEFAULT false;

DO $$ BEGIN
  ALTER TABLE public.salezy_catalog_items ADD CONSTRAINT salezy_catalog_items_units_per_pack_chk CHECK (units_per_pack >= 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.salezy_catalog_items ADD CONSTRAINT salezy_catalog_items_packs_per_box_chk CHECK (packs_per_box IS NULL OR packs_per_box >= 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Order lines record how many base units a line consumed (1 strip of 10 = 10).
ALTER TABLE public.salezy_order_items
  ADD COLUMN IF NOT EXISTS stock_units integer,
  ADD COLUMN IF NOT EXISTS sell_unit text;

CREATE OR REPLACE FUNCTION public.salezy_deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_item_id IS NOT NULL THEN
    UPDATE public.salezy_catalog_items
    SET stock = GREATEST(stock - COALESCE(NEW.stock_units, NEW.quantity), 0)
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

    UPDATE public.salezy_catalog_items
    SET is_available = false
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  END IF;
  RETURN NEW;
END;
$$;
