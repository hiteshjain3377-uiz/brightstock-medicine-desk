ALTER TABLE public.store_subscriptions DROP CONSTRAINT store_subscriptions_plan_type_check;

ALTER TABLE public.store_subscriptions ADD CONSTRAINT store_subscriptions_plan_type_check CHECK (plan_type = ANY (ARRAY['1_month', '3_months', '6_months', '12_months', 'lifetime', 'starter_3', 'starter_6', 'starter_12', 'pro_3', 'pro_6', 'pro_12']::text[]));