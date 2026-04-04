
CREATE TABLE public.subscription_plans (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_key text NOT NULL UNIQUE,
  name text NOT NULL,
  duration_months integer NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  is_active boolean DEFAULT true,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to subscription_plans"
ON public.subscription_plans FOR SELECT USING (true);

CREATE POLICY "Allow public update access to subscription_plans"
ON public.subscription_plans FOR UPDATE USING (true);

-- Seed default plans
INSERT INTO public.subscription_plans (plan_key, name, duration_months, price, description) VALUES
  ('3_months', 'Starter Plan', 3, 1299, '3 months access to all features'),
  ('6_months', 'Growth Plan', 6, 2199, '6 months access with priority support'),
  ('12_months', 'Pro Plan', 12, 3289, '12 months access with all premium features');
