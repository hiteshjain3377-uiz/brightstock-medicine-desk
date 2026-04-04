-- Add operating hours columns to stores table
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS menu_open_time time without time zone DEFAULT NULL,
ADD COLUMN IF NOT EXISTS menu_close_time time without time zone DEFAULT NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.stores.menu_open_time IS 'Digital menu operating start time';
COMMENT ON COLUMN public.stores.menu_close_time IS 'Digital menu operating end time';