-- SALEzy: Item prices include / exclude GST (Settings → Modules). Safe to re-run.
ALTER TABLE public.salezy_stores
  ADD COLUMN IF NOT EXISTS prices_include_gst boolean NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';
