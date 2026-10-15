-- SALEzy: logged-in devices for store admins
CREATE TABLE IF NOT EXISTS public.salezy_store_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  session_token text NOT NULL UNIQUE,
  device_name text NOT NULL DEFAULT 'Unknown device',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS salezy_store_admin_sessions_store_id_idx ON public.salezy_store_admin_sessions(store_id);
GRANT ALL ON public.salezy_store_admin_sessions TO service_role;
ALTER TABLE public.salezy_store_admin_sessions ENABLE ROW LEVEL SECURITY;
