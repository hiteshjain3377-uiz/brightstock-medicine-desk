-- 1. Extend platform_softwares with integration config
ALTER TABLE public.platform_softwares
  ADD COLUMN IF NOT EXISTS addon_supabase_url text,
  ADD COLUMN IF NOT EXISTS addon_supabase_anon_key text,
  ADD COLUMN IF NOT EXISTS data_permissions text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS webhook_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS webhook_endpoint text;

-- 2. store_addon_connections: API-key hash + status per store/software
CREATE TABLE IF NOT EXISTS public.store_addon_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  software_id uuid NOT NULL,
  api_key_hash text NOT NULL,
  api_key_prefix text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  data_permissions text[] NOT NULL DEFAULT '{}'::text[],
  connected_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_addon_connections_status_check
    CHECK (status IN ('active','revoked','suspended'))
);

CREATE INDEX IF NOT EXISTS idx_sac_store ON public.store_addon_connections(store_id);
CREATE INDEX IF NOT EXISTS idx_sac_software ON public.store_addon_connections(software_id);
CREATE INDEX IF NOT EXISTS idx_sac_hash ON public.store_addon_connections(api_key_hash);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sac_store_software_active
  ON public.store_addon_connections(store_id, software_id)
  WHERE status = 'active';

ALTER TABLE public.store_addon_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access to store_addon_connections"
  ON public.store_addon_connections FOR ALL
  USING (true) WITH CHECK (true);

CREATE TRIGGER trg_sac_updated_at
  BEFORE UPDATE ON public.store_addon_connections
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. webhook_logs: delivery attempts log
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid,
  software_id uuid,
  connection_id uuid,
  event text NOT NULL,
  endpoint text NOT NULL,
  request_payload jsonb,
  response_status integer,
  response_body text,
  error text,
  attempt integer NOT NULL DEFAULT 1,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wl_store ON public.webhook_logs(store_id);
CREATE INDEX IF NOT EXISTS idx_wl_software ON public.webhook_logs(software_id);
CREATE INDEX IF NOT EXISTS idx_wl_event ON public.webhook_logs(event);
CREATE INDEX IF NOT EXISTS idx_wl_created ON public.webhook_logs(created_at DESC);

ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read webhook_logs"
  ON public.webhook_logs FOR SELECT USING (true);

CREATE POLICY "Public insert webhook_logs"
  ON public.webhook_logs FOR INSERT WITH CHECK (true);
