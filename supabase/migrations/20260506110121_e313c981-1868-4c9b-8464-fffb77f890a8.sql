ALTER TABLE public.installed_addons
  ADD COLUMN IF NOT EXISTS inbound_key_prefix text,
  ADD COLUMN IF NOT EXISTS inbound_key_hash text,
  ADD COLUMN IF NOT EXISTS inbound_permissions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS inbound_last_used_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS installed_addons_inbound_key_hash_uniq
  ON public.installed_addons(inbound_key_hash)
  WHERE inbound_key_hash IS NOT NULL;