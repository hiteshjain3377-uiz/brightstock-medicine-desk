-- Add operations display enabled setting to stores table
ALTER TABLE public.stores 
ADD COLUMN operations_display_enabled boolean DEFAULT false;