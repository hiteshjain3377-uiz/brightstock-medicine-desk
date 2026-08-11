-- Add operating hours columns to stores table
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS catalog_open_time time without time zone DEFAULT NULL,
ADD COLUMN IF NOT EXISTS catalog_close_time time without time zone DEFAULT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.stores.catalog_open_time IS 'Digital catalog operating start time';
COMMENT ON COLUMN public.stores.catalog_close_time IS 'Digital catalog operating end time';