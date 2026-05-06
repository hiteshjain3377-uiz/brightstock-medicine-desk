ALTER TABLE public.store_addon_connections
  ADD COLUMN IF NOT EXISTS inbound_key_prefix text,
  ADD COLUMN IF NOT EXISTS inbound_key_hash text,
  ADD COLUMN IF NOT EXISTS inbound_permissions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS inbound_last_used_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS store_addon_connections_inbound_key_hash_uidx
  ON public.store_addon_connections (inbound_key_hash)
  WHERE inbound_key_hash IS NOT NULL;