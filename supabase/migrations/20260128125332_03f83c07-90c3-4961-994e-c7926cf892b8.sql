-- Add kitchen display enabled setting to stores table
ALTER TABLE public.stores 
ADD COLUMN kitchen_display_enabled boolean DEFAULT false;