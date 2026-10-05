-- Per-store barcode label / printer settings (custom size, margins, scale, field toggles).
ALTER TABLE public.salezy_stores
  ADD COLUMN IF NOT EXISTS label_print_settings jsonb;
COMMENT ON COLUMN public.salezy_stores.label_print_settings IS
  'Barcode sticker settings for this store only (JSON).';
NOTIFY pgrst, 'reload schema';
