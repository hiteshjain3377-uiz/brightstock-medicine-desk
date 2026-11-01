-- Apply to the connected SALEzy store service, not the isolated Cloud project.
-- Country-specific state options share the existing country's grants and policies.
ALTER TABLE public.salezy_supported_countries
  ADD COLUMN IF NOT EXISTS states text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.salezy_supported_countries.states IS
  'HeadAdmin-configured state names offered on both store signup pages for this country.';

-- These fields already exist in current full installs; ensure older hosts support them.
ALTER TABLE public.salezy_stores
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS address_state text,
  ADD COLUMN IF NOT EXISTS address_country text;
NOTIFY pgrst, 'reload schema';