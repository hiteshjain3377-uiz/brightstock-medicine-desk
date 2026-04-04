
-- SYNCED STORES
CREATE TABLE public.synced_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_store_id text NOT NULL,
  name text NOT NULL,
  owner_name text,
  email text,
  status text DEFAULT 'active',
  plan_type text,
  address text,
  city text,
  contact_number text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_store_id)
);
ALTER TABLE public.synced_stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_stores" ON public.synced_stores FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_stores" ON public.synced_stores FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_stores" ON public.synced_stores FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_stores" ON public.synced_stores FOR DELETE TO public USING (true);

-- SYNCED SUBSCRIPTIONS
CREATE TABLE public.synced_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_subscription_id text NOT NULL,
  external_store_id text,
  store_name text,
  plan_type text,
  amount numeric DEFAULT 0,
  payment_status text DEFAULT 'pending',
  start_date timestamptz,
  end_date timestamptz,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_subscription_id)
);
ALTER TABLE public.synced_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_subscriptions" ON public.synced_subscriptions FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_subscriptions" ON public.synced_subscriptions FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_subscriptions" ON public.synced_subscriptions FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_subscriptions" ON public.synced_subscriptions FOR DELETE TO public USING (true);

-- SYNCED TICKETS
CREATE TABLE public.synced_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_ticket_id text NOT NULL,
  external_store_id text,
  store_name text,
  subject text,
  description text,
  status text DEFAULT 'open',
  priority text DEFAULT 'medium',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_ticket_id)
);
ALTER TABLE public.synced_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_tickets" ON public.synced_tickets FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_tickets" ON public.synced_tickets FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_tickets" ON public.synced_tickets FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_tickets" ON public.synced_tickets FOR DELETE TO public USING (true);

-- SYNCED LEADS
CREATE TABLE public.synced_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_lead_id text NOT NULL,
  name text,
  email text,
  phone text,
  business_name text,
  city text,
  status text DEFAULT 'new',
  lead_stage text DEFAULT 'fresh',
  message text,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_lead_id)
);
ALTER TABLE public.synced_leads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_leads" ON public.synced_leads FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_leads" ON public.synced_leads FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_leads" ON public.synced_leads FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_leads" ON public.synced_leads FOR DELETE TO public USING (true);

-- SYNCED TRANSACTIONS
CREATE TABLE public.synced_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_transaction_id text NOT NULL,
  external_store_id text,
  store_name text,
  amount numeric DEFAULT 0,
  transaction_type text,
  payment_method text,
  transaction_date timestamptz,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_transaction_id)
);
ALTER TABLE public.synced_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_transactions" ON public.synced_transactions FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_transactions" ON public.synced_transactions FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_transactions" ON public.synced_transactions FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_transactions" ON public.synced_transactions FOR DELETE TO public USING (true);

-- SYNCED ANALYTICS
CREATE TABLE public.synced_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  product_slug text NOT NULL,
  external_store_id text,
  store_name text,
  metric_type text NOT NULL,
  metric_value numeric DEFAULT 0,
  metric_date date,
  created_at timestamptz DEFAULT now(),
  synced_at timestamptz DEFAULT now(),
  UNIQUE(product_id, external_store_id, metric_type, metric_date)
);
ALTER TABLE public.synced_analytics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read on synced_analytics" ON public.synced_analytics FOR SELECT TO public USING (true);
CREATE POLICY "Allow public insert on synced_analytics" ON public.synced_analytics FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow public update on synced_analytics" ON public.synced_analytics FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow public delete on synced_analytics" ON public.synced_analytics FOR DELETE TO public USING (true);

-- INDEXES
CREATE INDEX idx_synced_stores_product_slug ON public.synced_stores(product_slug);
CREATE INDEX idx_synced_subscriptions_product_slug ON public.synced_subscriptions(product_slug);
CREATE INDEX idx_synced_tickets_product_slug ON public.synced_tickets(product_slug);
CREATE INDEX idx_synced_leads_product_slug ON public.synced_leads(product_slug);
CREATE INDEX idx_synced_transactions_product_slug ON public.synced_transactions(product_slug);
CREATE INDEX idx_synced_analytics_product_slug ON public.synced_analytics(product_slug);
