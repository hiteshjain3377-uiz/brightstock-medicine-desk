
-- Create store_counters table for persistent counter configurations with passwords
CREATE TABLE public.store_counters (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  counter_name TEXT NOT NULL,
  cashier_name TEXT,
  password TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(store_id, counter_name)
);

-- Enable RLS
ALTER TABLE public.store_counters ENABLE ROW LEVEL SECURITY;

-- Allow public access (same pattern as other tables in this project)
CREATE POLICY "Allow public access to store_counters"
ON public.store_counters
FOR ALL
USING (true)
WITH CHECK (true);

-- Add realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.store_counters;
