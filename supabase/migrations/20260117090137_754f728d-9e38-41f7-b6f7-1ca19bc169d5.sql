-- Add catalog access type column to stores table
ALTER TABLE public.stores 
ADD COLUMN IF NOT EXISTS catalog_access_type text DEFAULT 'full_access';

-- Add catalog access radius column (in km)
ALTER TABLE public.stores 
ADD COLUMN IF NOT EXISTS catalog_access_radius numeric DEFAULT 2;

-- Add comment explaining the values
COMMENT ON COLUMN public.stores.catalog_access_type IS 'Access type: location_based, wifi_detection, full_access';