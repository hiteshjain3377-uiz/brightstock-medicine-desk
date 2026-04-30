-- Add-on plans (managed by Head Admin in Plan Settings)
CREATE TABLE public.addon_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  addon_key text NOT NULL,
  name text NOT NULL,
  description text,
  duration_months integer NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (addon_key, duration_months)
);

ALTER TABLE public.addon_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read addon plans" ON public.addon_plans
  FOR SELECT USING (true);
CREATE POLICY "Public can insert addon plans" ON public.addon_plans
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can update addon plans" ON public.addon_plans
  FOR UPDATE USING (true);
CREATE POLICY "Public can delete addon plans" ON public.addon_plans
  FOR DELETE USING (true);

CREATE TRIGGER trg_addon_plans_updated_at
  BEFORE UPDATE ON public.addon_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Store add-on subscriptions (purchased by clients)
CREATE TABLE public.store_addon_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  addon_key text NOT NULL,
  addon_plan_id uuid REFERENCES public.addon_plans(id) ON DELETE SET NULL,
  amount numeric NOT NULL DEFAULT 0,
  start_date timestamptz NOT NULL DEFAULT now(),
  end_date timestamptz,
  payment_status text NOT NULL DEFAULT 'pending',
  upi_transaction_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_addon_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can manage store addon subs" ON public.store_addon_subscriptions
  FOR ALL USING (true) WITH CHECK (true);

CREATE INDEX idx_store_addon_subs_store ON public.store_addon_subscriptions(store_id, addon_key);

CREATE TRIGGER trg_store_addon_subs_updated_at
  BEFORE UPDATE ON public.store_addon_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed the two add-ons with default pricing across 3/6/12 month durations
INSERT INTO public.addon_plans (addon_key, name, description, duration_months, price, display_order) VALUES
  ('whatsapp_bill', 'WhatsApp Bill Sharing', 'Send digital bills to customers via WhatsApp', 3, 299, 10),
  ('whatsapp_bill', 'WhatsApp Bill Sharing', 'Send digital bills to customers via WhatsApp', 6, 549, 10),
  ('whatsapp_bill', 'WhatsApp Bill Sharing', 'Send digital bills to customers via WhatsApp', 12, 999, 10),
  ('e_invoice',     'E-Invoice Sharing',     'Send digital tax invoices to customers',       3, 299, 20),
  ('e_invoice',     'E-Invoice Sharing',     'Send digital tax invoices to customers',       6, 549, 20),
  ('e_invoice',     'E-Invoice Sharing',     'Send digital tax invoices to customers',       12, 999, 20);
