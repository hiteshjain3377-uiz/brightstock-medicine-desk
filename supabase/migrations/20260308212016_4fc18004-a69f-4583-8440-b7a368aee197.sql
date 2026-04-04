
CREATE TABLE public.customer_feedback (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_name TEXT,
  customer_phone TEXT,
  rating INTEGER NOT NULL,
  comment TEXT,
  order_number TEXT,
  feedback_type TEXT DEFAULT 'general',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.customer_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit feedback" ON public.customer_feedback FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can view feedback" ON public.customer_feedback FOR SELECT USING (true);
CREATE POLICY "Anyone can delete feedback" ON public.customer_feedback FOR DELETE USING (true);
