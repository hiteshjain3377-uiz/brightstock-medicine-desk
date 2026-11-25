-- My Softwares tab: platform catalogue, per-store links, add-on API connections.
-- Idempotent: safe to re-run.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_platform_softwares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  icon_name text NOT NULL DEFAULT 'Box',
  default_url text,
  logo_url text,
  addon_supabase_url text,
  addon_supabase_anon_key text,
  webhook_endpoint text,
  webhook_enabled boolean NOT NULL DEFAULT false,
  data_permissions text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_store_softwares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  platform_software_id uuid NOT NULL REFERENCES public.medico_platform_softwares(id) ON DELETE CASCADE,
  custom_url text,
  custom_name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS medico_store_softwares_store_idx
  ON public.medico_store_softwares (store_id);
CREATE INDEX IF NOT EXISTS medico_store_softwares_platform_idx
  ON public.medico_store_softwares (platform_software_id);

CREATE TABLE IF NOT EXISTS public.medico_store_addon_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  software_id uuid NOT NULL REFERENCES public.medico_platform_softwares(id) ON DELETE CASCADE,
  connection_label text,
  api_key_hash text,
  api_key_prefix text NOT NULL DEFAULT '',
  data_permissions text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active',
  connected_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS medico_store_addon_connections_store_software_status_idx
  ON public.medico_store_addon_connections (store_id, software_id, status);

ALTER TABLE public.medico_platform_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_addon_connections ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_platform_softwares TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_store_softwares TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_store_addon_connections TO anon, authenticated;
GRANT ALL ON public.medico_platform_softwares TO service_role;
GRANT ALL ON public.medico_store_softwares TO service_role;
GRANT ALL ON public.medico_store_addon_connections TO service_role;

DROP POLICY IF EXISTS "medico_platform_softwares_all" ON public.medico_platform_softwares;
CREATE POLICY "medico_platform_softwares_all" ON public.medico_platform_softwares FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_store_softwares_all" ON public.medico_store_softwares;
CREATE POLICY "medico_store_softwares_all" ON public.medico_store_softwares FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_store_addon_connections_all" ON public.medico_store_addon_connections;
CREATE POLICY "medico_store_addon_connections_all" ON public.medico_store_addon_connections FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
