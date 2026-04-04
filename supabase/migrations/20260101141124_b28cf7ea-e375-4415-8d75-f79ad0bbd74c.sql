-- Add google_review_url field to stores table
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS google_review_url TEXT;