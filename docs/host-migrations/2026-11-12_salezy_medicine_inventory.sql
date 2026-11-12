-- Apply on the connected store service hosting salezy_catalog_items, not Cloud menu_items.
-- Additive: preserve historical brand, item-type and unit values.
ALTER TABLE public.salezy_catalog_items
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS rack_location text;
NOTIFY pgrst, 'reload schema';