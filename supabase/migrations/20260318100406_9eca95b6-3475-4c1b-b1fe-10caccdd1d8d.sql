
CREATE TABLE public.connected_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_name text NOT NULL,
  product_slug text NOT NULL UNIQUE,
  description text,
  api_key text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  last_sync_at timestamptz,
  total_stores_synced integer NOT NULL DEFAULT 0,
  total_tickets_synced integer NOT NULL DEFAULT 0,
  total_subscriptions_synced integer NOT NULL DEFAULT 0,
  webhook_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.connected_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on connected_products" ON public.connected_products
  FOR SELECT TO public USING (true);

CREATE POLICY "Allow public insert on connected_products" ON public.connected_products
  FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Allow public update on connected_products" ON public.connected_products
  FOR UPDATE TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public delete on connected_products" ON public.connected_products
  FOR DELETE TO public USING (true);

CREATE TABLE public.product_sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.connected_products(id) ON DELETE CASCADE,
  sync_type text NOT NULL,
  direction text NOT NULL DEFAULT 'inbound',
  records_count integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'success',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.product_sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to product_sync_logs" ON public.product_sync_logs
  FOR ALL TO public USING (true) WITH CHECK (true);
