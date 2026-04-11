
CREATE TABLE public.food_aggregators (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.food_aggregators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can manage food aggregators"
ON public.food_aggregators
FOR ALL
USING (true)
WITH CHECK (true);
