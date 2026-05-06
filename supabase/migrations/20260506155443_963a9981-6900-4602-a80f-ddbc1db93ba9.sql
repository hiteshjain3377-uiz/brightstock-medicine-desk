
CREATE TABLE public.membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  tier text NOT NULL CHECK (tier IN ('bronze','silver','gold')),
  is_enabled boolean NOT NULL DEFAULT true,
  price numeric NOT NULL DEFAULT 0,
  duration_months integer NOT NULL DEFAULT 12,
  special_discount_percentage numeric NOT NULL DEFAULT 0,
  members_only_offer text,
  birthday_reward text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, tier)
);

ALTER TABLE public.membership_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public access to membership_plans"
  ON public.membership_plans FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_membership_plans_updated_at
  BEFORE UPDATE ON public.membership_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.customer_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  tier text NOT NULL CHECK (tier IN ('bronze','silver','gold')),
  start_date timestamptz NOT NULL DEFAULT now(),
  end_date timestamptz,
  amount_paid numeric NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, customer_phone)
);

ALTER TABLE public.customer_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public access to customer_memberships"
  ON public.customer_memberships FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_customer_memberships_updated_at
  BEFORE UPDATE ON public.customer_memberships
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_customer_memberships_store_phone ON public.customer_memberships(store_id, customer_phone);
