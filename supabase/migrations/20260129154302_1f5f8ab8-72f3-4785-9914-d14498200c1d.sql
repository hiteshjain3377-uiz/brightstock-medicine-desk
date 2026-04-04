-- Add password column to stores table (defaults to access_code)
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS admin_password TEXT;

-- Set default password to access_code for existing stores
UPDATE public.stores SET admin_password = access_code WHERE admin_password IS NULL;

-- Add face data column for store admin verification
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS admin_face_data TEXT;