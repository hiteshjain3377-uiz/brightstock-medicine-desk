-- Create linked_stores table for multi-store management
CREATE TABLE public.linked_stores (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  primary_store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  linked_store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  linked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(primary_store_id, linked_store_id)
);

-- Add index for faster lookups
CREATE INDEX idx_linked_stores_primary ON public.linked_stores(primary_store_id);
CREATE INDEX idx_linked_stores_linked ON public.linked_stores(linked_store_id);

-- Enable RLS
ALTER TABLE public.linked_stores ENABLE ROW LEVEL SECURITY;

-- Allow public access (admin auth is handled via access codes)
CREATE POLICY "Allow public access to linked_stores" 
ON public.linked_stores 
FOR ALL 
USING (true)
WITH CHECK (true);