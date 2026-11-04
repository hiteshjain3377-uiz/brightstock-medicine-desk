-- Apply to the connected store service that owns salezy_stores.
-- NULL preserves the prior GST on/off value until explicitly saved.
ALTER TABLE public.salezy_stores ADD COLUMN IF NOT EXISTS gst_enabled boolean DEFAULT NULL;
COMMENT ON COLUMN public.salezy_stores.gst_enabled IS 'Independent POS GST on/off flag. NULL uses legacy prices_include_gst gate; prices_include_gst now controls inclusive/exclusive treatment only.';