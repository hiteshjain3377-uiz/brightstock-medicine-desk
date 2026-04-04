-- Create discount_milestones table for progressive discounts
CREATE TABLE public.discount_milestones (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  threshold NUMERIC NOT NULL,
  discount_percentage NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.discount_milestones ENABLE ROW LEVEL SECURITY;

-- Create policy for public access (matching other tables in this project)
CREATE POLICY "Allow public access to discount_milestones" 
  ON public.discount_milestones 
  FOR ALL 
  USING (true) 
  WITH CHECK (true);

-- Create index for faster lookups by store
CREATE INDEX idx_discount_milestones_store_id ON public.discount_milestones(store_id);

-- Create index for ordering by threshold
CREATE INDEX idx_discount_milestones_threshold ON public.discount_milestones(threshold);