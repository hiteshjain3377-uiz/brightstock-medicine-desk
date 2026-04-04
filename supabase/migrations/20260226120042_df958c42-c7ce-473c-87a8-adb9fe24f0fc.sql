
-- Create loyalty_discounts table for visit-based customer discounts
CREATE TABLE public.loyalty_discounts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  visit_threshold INTEGER NOT NULL,
  discount_percentage NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(store_id, visit_threshold)
);

-- Enable RLS
ALTER TABLE public.loyalty_discounts ENABLE ROW LEVEL SECURITY;

-- Allow public read/write (store-level, no auth)
CREATE POLICY "Allow public select on loyalty_discounts" ON public.loyalty_discounts FOR SELECT USING (true);
CREATE POLICY "Allow public insert on loyalty_discounts" ON public.loyalty_discounts FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on loyalty_discounts" ON public.loyalty_discounts FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on loyalty_discounts" ON public.loyalty_discounts FOR DELETE USING (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.loyalty_discounts;
