INSERT INTO public.subscription_plans (plan_key, name, duration_months, price, plan_tier, is_active, description)
VALUES
  ('starter_3', 'Starter', 3, 999, 'starter', true, '3-month Starter plan with core POS features'),
  ('starter_6', 'Starter', 6, 1799, 'starter', true, '6-month Starter plan with core POS features'),
  ('starter_12', 'Starter', 12, 3349, 'starter', true, '12-month Starter plan with core POS features'),
  ('pro_3', 'Pro', 3, 1999, 'pro', true, '3-month Pro plan with all features unlocked'),
  ('pro_6', 'Pro', 6, 3499, 'pro', true, '6-month Pro plan with all features unlocked'),
  ('pro_12', 'Pro', 12, 5549, 'pro', true, '12-month Pro plan with all features unlocked');