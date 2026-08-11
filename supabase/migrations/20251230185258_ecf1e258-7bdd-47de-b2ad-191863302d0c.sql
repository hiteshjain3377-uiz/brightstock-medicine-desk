-- Add recommended_pairing column to catalog_items table
ALTER TABLE public.catalog_items 
ADD COLUMN recommended_pairing text[] DEFAULT NULL;