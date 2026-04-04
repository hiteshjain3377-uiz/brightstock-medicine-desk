-- Add business configuration columns to stores table
ALTER TABLE public.stores 
ADD COLUMN IF NOT EXISTS tagline text,
ADD COLUMN IF NOT EXISTS address text,
ADD COLUMN IF NOT EXISTS google_location_url text,
ADD COLUMN IF NOT EXISTS gst_percentage numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS takeaway_packing_charge numeric DEFAULT 0,
ADD COLUMN IF NOT EXISTS upi_id text,
ADD COLUMN IF NOT EXISTS upi_name text;