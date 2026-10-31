-- Apply to the connected SALEzy store service, not the separate app Cloud.
-- Additive and safe to rerun. Existing variants retain item-date inheritance.
ALTER TABLE public.salezy_item_variants
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS use_item_dates boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.salezy_item_variants.use_item_dates IS
  'True: inherit parent item MFG/expiry dates. False: use only this variant dates, including null for explicitly undated variants.';
COMMENT ON COLUMN public.salezy_item_variants.manufacture_date IS
  'Independent variant manufacture date, used only when use_item_dates is false.';
COMMENT ON COLUMN public.salezy_item_variants.expiry_date IS
  'Independent variant expiry date, used only when use_item_dates is false.';
NOTIFY pgrst, 'reload schema';