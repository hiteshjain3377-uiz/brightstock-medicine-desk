
CREATE TABLE public.registration_promo_codes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL DEFAULT 'percentage',
  discount_value NUMERIC NOT NULL DEFAULT 0,
  max_discount NUMERIC,
  min_order_value NUMERIC DEFAULT 0,
  usage_limit INTEGER,
  used_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  valid_from TIMESTAMP WITH TIME ZONE,
  valid_until TIMESTAMP WITH TIME ZONE,
  applies_to TEXT NOT NULL DEFAULT 'registration',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.registration_promo_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on registration_promo_codes" ON public.registration_promo_codes FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on registration_promo_codes" ON public.registration_promo_codes FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on registration_promo_codes" ON public.registration_promo_codes FOR UPDATE TO public USING (true);
CREATE POLICY "Allow public delete on registration_promo_codes" ON public.registration_promo_codes FOR DELETE TO public USING (true);
