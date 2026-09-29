CREATE TABLE IF NOT EXISTS public.barcode_catalog (
  barcode text PRIMARY KEY,
  item_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.barcode_catalog TO anon, authenticated;
GRANT ALL ON public.barcode_catalog TO service_role;
ALTER TABLE public.barcode_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read the barcode catalog" ON public.barcode_catalog FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX IF NOT EXISTS barcode_catalog_upper_idx ON public.barcode_catalog (upper(barcode));