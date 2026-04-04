-- Add recommended_pairing column to menu_items table
ALTER TABLE public.menu_items 
ADD COLUMN recommended_pairing text[] DEFAULT NULL;