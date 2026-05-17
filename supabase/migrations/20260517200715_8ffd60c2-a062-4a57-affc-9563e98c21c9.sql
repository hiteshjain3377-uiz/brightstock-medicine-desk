ALTER TABLE public.store_subscriptions
  ADD COLUMN IF NOT EXISTS install_id text;

ALTER TABLE public.store_subscriptions
  DROP CONSTRAINT IF EXISTS store_subscriptions_plan_type_check;

ALTER TABLE public.store_subscriptions
  ADD CONSTRAINT store_subscriptions_plan_type_check
  CHECK (plan_type = ANY (ARRAY[
    '1_month'::text, '3_months'::text, '6_months'::text, '12_months'::text, 'lifetime'::text,
    'starter_3'::text, 'starter_6'::text, 'starter_12'::text,
    'growth_3'::text, 'growth_6'::text, 'growth_12'::text,
    'pro_3'::text, 'pro_6'::text, 'pro_12'::text,
    'local_3'::text, 'local_6'::text, 'local_12'::text, 'local_lifetime'::text
  ]));

CREATE INDEX IF NOT EXISTS idx_store_subscriptions_license_lookup
  ON public.store_subscriptions(upi_transaction_id)
  WHERE upi_transaction_id IS NOT NULL;