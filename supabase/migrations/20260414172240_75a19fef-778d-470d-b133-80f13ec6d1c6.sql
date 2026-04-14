
-- Create supported_countries table
CREATE TABLE public.supported_countries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  currency_code TEXT NOT NULL,
  currency_symbol TEXT NOT NULL,
  currency_name TEXT NOT NULL,
  price_step_up_percentage DECIMAL DEFAULT 0,
  price_step_down_percentage DECIMAL DEFAULT 0,
  final_plan_price DECIMAL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.supported_countries ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Anyone can view supported countries"
ON public.supported_countries FOR SELECT
TO public
USING (true);

CREATE POLICY "Anyone can manage supported countries"
ON public.supported_countries FOR ALL
TO public
USING (true)
WITH CHECK (true);

-- Add country columns to stores
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS country_code TEXT;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS country_name TEXT;

-- Seed India as default
INSERT INTO public.supported_countries (country_name, country_code, currency_code, currency_symbol, currency_name, price_step_up_percentage, price_step_down_percentage, is_active)
VALUES ('India', 'IN', 'INR', '₹', 'Indian Rupee', 0, 0, true);

-- Set defaults for existing stores
UPDATE public.stores SET country_code = 'IN', country_name = 'India' WHERE country_code IS NULL;
